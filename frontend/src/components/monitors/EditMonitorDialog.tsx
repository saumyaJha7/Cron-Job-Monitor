import { useMemo, useState } from "react";
import { ApiError } from "../../api/monitor.api";
import { useUpdateMonitor } from "../../hooks/useMonitors";
import {
  convertIntervalToSeconds,
  type MonitorFormValues,
} from "../../schemas/monitor.schema";
import type { Monitor, UpdateMonitorInput } from "../../types/monitor.types";
import { secondsToIntervalParts } from "../../utils/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { MonitorForm } from "./MonitorForm";

interface EditMonitorDialogProps {
  monitor: Monitor | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditMonitorDialog({
  monitor,
  open,
  onOpenChange,
}: EditMonitorDialogProps) {
  const updateMutation = useUpdateMonitor();
  const [serverError, setServerError] = useState<string | null>(null);

  const defaultValues = useMemo<MonitorFormValues>(() => {
    if (!monitor) {
      return {
        name: "",
        desc: "",
        intervalValue: 5,
        intervalUnit: "minutes",
        notificationsEnabled: true,
        gracePeriod: 60,
      };
    }

    const intervalParts = secondsToIntervalParts(monitor.interval);
    return {
      name: monitor.name,
      desc: monitor.desc ?? "",
      intervalValue: intervalParts.value,
      intervalUnit: intervalParts.unit,
      notificationsEnabled: monitor.notificationsEnabled ?? true,
      gracePeriod: monitor.gracePeriod,
    };
  }, [monitor]);

  function handleOpenChange(nextOpen: boolean) {
    if (updateMutation.isPending) {
      return;
    }
    if (!nextOpen) {
      setServerError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(values: MonitorFormValues) {
    if (!monitor || updateMutation.isPending) {
      return;
    }
    setServerError(null);

    const payload: UpdateMonitorInput = {};
    const nextName = values.name.trim();
    const nextDesc = (values.desc ?? "").trim();
    const prevDesc = (monitor.desc ?? "").trim();
    const nextInterval = convertIntervalToSeconds(
      values.intervalValue,
      values.intervalUnit,
    );

    if (nextName !== monitor.name) {
      payload.name = nextName;
    }
    if (nextDesc !== prevDesc) {
      payload.desc = nextDesc;
    }
    if (nextInterval !== monitor.interval) {
      payload.interval = nextInterval;
    }
    if (values.notificationsEnabled !== (monitor.notificationsEnabled ?? true)) {
      payload.notificationsEnabled = values.notificationsEnabled;
    }
    if (values.gracePeriod !== monitor.gracePeriod) {
      payload.gracePeriod = values.gracePeriod;
    }

    if (Object.keys(payload).length === 0) {
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: monitor._id,
        data: payload,
      });
      onOpenChange(false);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Unable to update monitor. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open && Boolean(monitor)} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit monitor</DialogTitle>
          <DialogDescription>
            Update configuration for {monitor?.name ?? "this monitor"}.
          </DialogDescription>
        </DialogHeader>

        {monitor && (
          <MonitorForm
            key={monitor._id}
            defaultValues={defaultValues}
            isSubmitting={updateMutation.isPending}
            serverError={serverError}
            submitLabel="Save Changes"
            submittingLabel="Saving…"
            requireChanges
            onCancel={() => handleOpenChange(false)}
            onSubmit={handleSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
