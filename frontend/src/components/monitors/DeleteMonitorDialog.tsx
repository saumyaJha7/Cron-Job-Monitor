import { useState } from "react";
import { ApiError } from "../../api/monitor.api";
import { useDeleteMonitor } from "../../hooks/useMonitors";
import type { Monitor } from "../../types/monitor.types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";

interface DeleteMonitorDialogProps {
  monitor: Monitor | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeleteMonitorDialog({
  monitor,
  open,
  onOpenChange,
  onDeleted,
}: DeleteMonitorDialogProps) {
  const deleteMutation = useDeleteMonitor();
  const [serverError, setServerError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (deleteMutation.isPending) {
      return;
    }
    if (!nextOpen) {
      setServerError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirmDelete() {
    if (!monitor || deleteMutation.isPending) {
      return;
    }
    setServerError(null);

    try {
      await deleteMutation.mutateAsync(monitor._id);
      onOpenChange(false);
      onDeleted?.();
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Unable to delete monitor. Please try again.",
      );
    }
  }

  return (
    <AlertDialog
      open={open && Boolean(monitor)}
      onOpenChange={handleOpenChange}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete monitor?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to permanently delete{" "}
            <span className="font-medium text-foreground">
              &ldquo;{monitor?.name}&rdquo;
            </span>
            ? This also removes its heartbeat and incident history. You can’t undo this.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={deleteMutation.isPending}
            onClick={(event) => {
              event.preventDefault();
              void handleConfirmDelete();
            }}
          >
            {deleteMutation.isPending ? "Deleting…" : "Delete Monitor"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
