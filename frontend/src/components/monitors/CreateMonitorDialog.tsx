import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../../api/monitor.api";
import { useCreateMonitor } from "../../hooks/useMonitors";
import {
  convertIntervalToSeconds,
  type MonitorFormValues,
} from "../../schemas/monitor.schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { MonitorForm } from "./MonitorForm";

interface CreateMonitorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CREATE_DEFAULTS: MonitorFormValues = {
  name: "",
  desc: "",
  intervalValue: 5,
  intervalUnit: "minutes",
  notificationsEnabled: true,
  gracePeriod: 60,
};

export function CreateMonitorDialog({
  open,
  onOpenChange,
}: CreateMonitorDialogProps) {
  const navigate = useNavigate();
  const createMutation = useCreateMonitor();
  const [serverError, setServerError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  function handleOpenChange(nextOpen: boolean) {
    if (createMutation.isPending) {
      return;
    }
    if (!nextOpen) {
      setServerError(null);
      setFormKey((k) => k + 1);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(values: MonitorFormValues) {
    if (createMutation.isPending) {
      return;
    }
    setServerError(null);

    const intervalSeconds = convertIntervalToSeconds(
      values.intervalValue,
      values.intervalUnit,
    );
    const trimmedDesc = values.desc?.trim();

    try {
      const created = await createMutation.mutateAsync({
        name: values.name.trim(),
        ...(trimmedDesc ? { desc: trimmedDesc } : {}),
        interval: intervalSeconds,
        notificationsEnabled: values.notificationsEnabled,
        gracePeriod: values.gracePeriod,
      });

      setFormKey((k) => k + 1);
      onOpenChange(false);
      navigate(`/monitors/${created._id}`);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Unable to create monitor. Please try again.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create monitor</DialogTitle>
          <DialogDescription>
            Register a scheduled job to generate a dedicated heartbeat URL.
          </DialogDescription>
        </DialogHeader>

        <MonitorForm
          key={formKey}
          defaultValues={CREATE_DEFAULTS}
          isSubmitting={createMutation.isPending}
          serverError={serverError}
          submitLabel="Create Monitor"
          submittingLabel="Creating…"
          onCancel={() => handleOpenChange(false)}
          onSubmit={handleSubmit}
        />
      </DialogContent>
    </Dialog>
  );
}
