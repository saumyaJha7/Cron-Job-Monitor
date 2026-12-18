import { expect, test } from "bun:test";
import { activeMonitorLockCount, withMonitorLock } from "../src/utils/monitor-lock.ts";

test("locks isolate keys, survive rejection and preserve waiting order", async () => {
  const order: number[] = [];
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const first = withMonitorLock("AB", async () => {
    await gate;
    order.push(1);
    throw new Error("expected");
  }).catch((error) => expect(error.message).toBe("expected"));
  const second = withMonitorLock("ab", async () => {
    expect(activeMonitorLockCount()).toBe(1);
    order.push(2);
  });
  await withMonitorLock("cd", async () => order.push(0));
  expect(order).toEqual([0]);
  release();
  await first;
  const third = withMonitorLock("AB", async () => order.push(3));
  await Promise.all([second, third]);
  expect(order).toEqual([0, 1, 2, 3]);
  expect(activeMonitorLockCount()).toBe(0);
});
