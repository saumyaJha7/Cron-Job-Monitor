import { test, expect } from "bun:test";
import mongoose from "mongoose";
import { once } from "node:events";

// Opt in explicitly. Only the random database below may be dropped.
test.skipIf(process.env.RUN_INCIDENT_DB_TESTS !== "1")(
  "incident lifecycle, ownership, concurrency and partial failures",
  async () => {
    const name = "inc_" + crypto.randomUUID().replaceAll("-", "");
    const previousName = process.env.MONGODB_DB_NAME;
    process.env.MONGODB_DB_NAME = name;
    const { default: app } = await import("../src/app.ts");
    const { auth } = await import("../src/config/auth.ts");
    const { authClient } = await import("../src/config/db.ts");
    const { connectMongoose } = await import("../src/config/mongoose.ts");
    const { Monitor } = await import("../src/models/monitor.model.ts");
    const { Incident } = await import("../src/models/incident.model.ts");
    const { Heartbeat } = await import("../src/models/heartbeat.model.ts");
    const { checkMonitors } = await import("../src/workers/monitor.worker.ts");
    const { activeMonitorLockCount } = await import("../src/utils/monitor-lock.ts");
    const { createProducer, setPublisher } = await import("../src/notifications/producer.ts");
    const jobs = [];
    let unavailable = false;
    let attempts = 0;
    setPublisher(createProducer(async id => id === "owner"
      ? { emailVerified: true, email: "test@example.invalid" } : null,
      async job => {
        attempts++;
        if (unavailable) throw new Error("Redis offline");
        jobs.push(job);
      }));
    const server = app.listen(0, "127.0.0.1");
    const listening = once(server, "listening");
    const originalSession = auth.api.getSession;
    const originalExec = mongoose.Query.prototype.exec;
    let intercept = async () => {};
    try {
      await listening;
      await connectMongoose();
      expect(mongoose.connection.name).toBe(name);
      await Promise.all([Monitor.init(), Incident.init(), Heartbeat.init()]);
      const indexes = await Incident.listIndexes();
      expect(indexes).toContainEqual(expect.objectContaining({
        key: { monitorId: 1, startedAt: -1 },
      }));
      expect(indexes).toContainEqual(expect.objectContaining({
        key: { monitorId: 1 }, unique: true,
        partialFilterExpression: { resolvedAt: null },
      }));

      const base = "http://127.0.0.1:" + server.address().port + "/api/";
      async function request(path, status = 200, method = "GET", body, user = "owner") {
        const response = await fetch(base + path, {
          method, body: JSON.stringify(body),
          headers: { "content-type": "application/json", "x-test-user": user },
        });
        expect(response.status).toBe(status);
        return (await response.json()).data;
      }
      await request("monitor/bad/incidents", 401);
      auth.api.getSession = async ({ headers }) => ({
        user: { id: headers.get("x-test-user") },
      });
      const create = () => request("monitor", 201, "POST", { name: "Test", interval: 300 });
      const a = await create();
      const b = await create();
      const id = a._id;
      const path = "monitor/" + id;
      const history = path + "/incidents";
      const ping = (status = 200) =>
        request("heartbeat/" + a.heartbeatUrl.split("/").pop(), status, "POST");
      const state = () => Monitor.findById(id).lean();
      const overdue = () => Monitor.updateOne({ _id: id }, {
        lastPingedAt: new Date(Date.now() - 600_000),
      });
      const open = () => Incident.findOne({ monitorId: id, resolvedAt: null }).lean();
      const scan = () => checkMonitors();
      await request("monitor/bad/incidents", 400);
      await request("monitor/" + new mongoose.Types.ObjectId() + "/incidents", 404);
      await request(history, 404, "GET", undefined, "other");
      await request(path, 400, "PATCH", { statusChangedAt: new Date() });
      expect(a.notificationsEnabled).toBe(true);
      await Monitor.updateOne({ _id: id }, { $unset: { notificationsEnabled: 1 } });
      expect((await request(path)).notificationsEnabled).toBe(true);
      await request(path, 400, "PATCH", { notificationsEnabled: "false" });
      await request(path, 400, "PATCH", { to: "other@example.invalid" });
      await request(path, 404, "PATCH", { notificationsEnabled: false }, "other");
      console.log("Checking lifecycle and access");
      await scan();
      expect((await state()).statusChangedAt).toBeNull();
      await ping();
      const first = await state();
      expect(first.statusChangedAt).toEqual(first.lastPingedAt);
      await Promise.all([ping(), ping(), ping()]);
      expect((await state()).statusChangedAt).toEqual(first.statusChangedAt);
      expect((await state()).lastPingedAt).toEqual(
        (await Heartbeat.findOne({ monitorId: id }).sort({ receivedAt: -1 })).receivedAt,
      );
      expect(await request(history)).toEqual([]);
      expect(jobs).toHaveLength(0);
      await fail(Monitor, "updateOne", () => ping(500));
      expect(await Heartbeat.countDocuments({ monitorId: id })).toBe(4);
      await fail(Incident, "findOne", () => ping());
      expect(await Heartbeat.countDocuments({ monitorId: id })).toBe(5);

      // Pause one database boundary, then run a competing operation.
      mongoose.Query.prototype.exec = async function (...args) {
        const result = await originalExec.apply(this, args);
        await intercept(this);
        return result;
      };
      async function pause(queryMatches, start, compete) {
        const reached = Promise.withResolvers();
        const resume = Promise.withResolvers();
        intercept = async (query) => {
          if (!queryMatches(query)) return;
          intercept = async () => {};
          reached.resolve();
          await resume.promise;
        };
        const running = start();
        console.log("Checking race at", queryMatches.name);
        const timeout = setTimeout(() => reached.reject(new Error("Query boundary missed")), 15000);
        try {
          await Promise.race([reached.promise, running.then(() => {
            throw new Error("Query completed without pausing");
          })]);
        } finally {
          clearTimeout(timeout);
        }
        try {
          await compete();
        } finally {
          resume.resolve();
        }
        await running;
      }
      const candidate = q => q.model === Monitor && q.op === "find" && q.getFilter().$expr;
      await overdue();
      await pause(candidate, scan, () => ping());
      expect(await open()).toBeNull();
      await overdue();
      await pause(candidate, scan, () => request(path, 200, "PATCH", { interval: 900 }));
      expect((await state()).status).toBe("healthy");
      await request(path, 200, "PATCH", { interval: 300 });

      // Receipt before detection, token lookup finishes after detection.
      const tokenLookup = q => q.model === Monitor && q.op === "findOne" &&
        q.getFilter().secretToken && !q.getFilter()._id;
      await pause(tokenLookup, () => ping(), scan);
      const [queued] = await request(history);
      expect(jobs.map(j => j.transition.event)).toEqual(["incident", "recovery"]);
      expect(jobs[0].transition.data.incidentId).toBe(queued._id);
      expect(jobs[1].transition.data.incidentResolvedAt).toBe(queued.resolvedAt);
      expect(queued.resolvedAt).toBe(queued.startedAt);
      expect((await state()).lastPingedAt.getTime()).toBeLessThanOrEqual(Date.parse(queued.startedAt));

      await overdue();
      let recovery;
      const transitioned = q => q.model === Monitor && q.op === "updateOne" &&
        q.getUpdate().$set?.status === "down";
      await pause(transitioned, scan, async () => {
        const lookedUp = Promise.withResolvers();
        intercept = async q => { if (tokenLookup(q)) lookedUp.resolve(); };
        recovery = ping();
        await lookedUp.promise;
      });
      await recovery;
      expect(await open()).toBeNull();
      expect((await request(history))[1]).toEqual(queued);

      await overdue();
      await scan();
      await scan();
      expect(jobs).toHaveLength(5);
      console.log("Checking unique index");
      const current = await open();
      expect(current.startedAt).toEqual((await state()).statusChangedAt);
      expect(await Incident.countDocuments({ monitorId: id })).toBe(3);
      let duplicateCode;
      try {
        await Incident.create({ monitorId: id, startedAt: new Date() });
      } catch (error) {
        duplicateCode = error.code;
      }
      expect(duplicateCode).toBe(11000);
      console.log("Duplicate open incident rejected");
      await Incident.create({ monitorId: b._id, startedAt: new Date() });
      await request(path, 404, "DELETE", undefined, "other");
      expect(String((await open())._id)).toBe(String(current._id));
      await scan();
      expect(await Incident.countDocuments({ monitorId: b._id, resolvedAt: null })).toBe(0);

      console.log("Checking reconciliation failures");
      async function fail(model, method, operation) {
        const original = model[method];
        model[method] = () => { throw new Error("Injected failure"); };
        try { await operation(); } finally { model[method] = original; }
      }
      await fail(Incident, "findOneAndUpdate", () => ping());
      const recovered = await state();
      expect(recovered.status).toBe("healthy");
      expect(await open()).toBeTruthy();
      await scan();
      expect((await Incident.findById(current._id)).resolvedAt).toEqual(recovered.statusChangedAt);
      await overdue();
      await fail(Incident, "create", scan);
      expect((await state()).status).toBe("down");
      expect(await open()).toBeNull();
      await scan();
      expect((await open()).startedAt).toEqual((await state()).statusChangedAt);
      await Incident.updateOne({ monitorId: id, resolvedAt: null }, {
        startedAt: new Date(Date.now() - 10000),
      });
      await scan();
      expect((await open()).startedAt).toEqual((await state()).statusChangedAt);
      await Incident.deleteMany({ monitorId: id });
      await Monitor.updateOne({ _id: id }, { $unset: { statusChangedAt: 1 } });
      await scan();
      expect(await open()).toBeTruthy();
      await fail(Heartbeat, "create", () => ping());
      expect(await open()).toBeNull();
      expect(jobs).toHaveLength(5); // No replay from reconciliation or legacy history.
      await request(path, 200, "PATCH", { notificationsEnabled: false });
      expect((await request(path)).notificationsEnabled).toBe(false);
      await overdue();
      await scan();
      await ping();
      expect(attempts).toBe(5);
      await request(path, 200, "PATCH", { notificationsEnabled: true });
      unavailable = true;
      await overdue();
      await scan();
      expect(await open()).toBeTruthy();
      await ping();
      expect(await open()).toBeNull();
      expect((await state()).status).toBe("healthy");
      expect(attempts).toBe(7);
      unavailable = false;
      await Incident.deleteMany({ monitorId: id });
      console.log("Checking response projection and cleanup");
      const now = Date.now();
      await Incident.insertMany(Array.from({ length: 55 }, (_, i) => ({
        monitorId: id, startedAt: new Date(now - 100000 - i), resolvedAt: new Date(now),
      })));
      const rows = await request(history);
      expect(rows.length).toBe(50);
      expect(Object.keys(rows[0]).sort()).toEqual(["_id", "resolvedAt", "startedAt"]);
      expect(rows.every((row, i) => !i || row.startedAt <= rows[i - 1].startedAt)).toBe(true);
      expect(Date.parse(rows[49].startedAt)).toBe(now - 100049);

      let deletion;
      await overdue();
      await pause(transitioned, scan, async () => {
        deletion = request(path, 200, "DELETE");
      });
      await deletion;
      await ping(404);
      expect(await Heartbeat.countDocuments({ monitorId: id })).toBe(0);
      expect(await Incident.countDocuments({ monitorId: id })).toBe(0);
      expect(await Incident.countDocuments({ monitorId: b._id })).toBe(1);
      await fail(Heartbeat, "deleteMany", () => request("monitor/" + b._id, 200, "DELETE"));
      expect(await Incident.countDocuments()).toBe(0);
      const failedCleanup = await create();
      await request("heartbeat/" + failedCleanup.heartbeatUrl.split("/").pop(), 200, "POST");
      await Incident.create({ monitorId: failedCleanup._id, startedAt: new Date() });
      await fail(Incident, "deleteMany", () =>
        request("monitor/" + failedCleanup._id, 200, "DELETE"));
      expect(await Heartbeat.countDocuments({ monitorId: failedCleanup._id })).toBe(0);
      expect(await Incident.countDocuments({ monitorId: failedCleanup._id })).toBe(1);
      await request("monitor/" + failedCleanup._id + "/incidents", 404);
      const c = await create();
      await pause(tokenLookup, () => request("heartbeat/" + c.heartbeatUrl.split("/").pop(), 404, "POST"),
        () => request("monitor/" + c._id, 200, "DELETE"));
      expect(activeMonitorLockCount()).toBe(0);
    } finally {
      setPublisher();
      mongoose.Query.prototype.exec = originalExec;
      auth.api.getSession = originalSession;
      server.close();
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === name) {
        await mongoose.connection.dropDatabase();
        console.log("Removed isolated test database");
      }
      await mongoose.disconnect();
      await authClient.close();
      if (previousName === undefined) delete process.env.MONGODB_DB_NAME;
      else process.env.MONGODB_DB_NAME = previousName;
    }
  },
  300000,
);
