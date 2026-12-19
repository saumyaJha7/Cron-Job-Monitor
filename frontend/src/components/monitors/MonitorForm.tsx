import { LoaderCircle } from "lucide-react";
import { useEffect, useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import {
  convertIntervalToSeconds,
  monitorFormSchema,
  type MonitorFormValues,
} from "../../schemas/monitor.schema";
import { INTERVAL_UNIT_OPTIONS } from "../../utils/format";
import { Button } from "../ui/button";
import { DialogFooter } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

interface MonitorFormProps {
  defaultValues: MonitorFormValues;
  isSubmitting: boolean;
  serverError: string | null;
  submitLabel: string;
  submittingLabel: string;
  requireChanges?: boolean;
  onCancel: () => void;
  onSubmit: (values: MonitorFormValues) => Promise<void>;
}

const parseNumberInput = (value: unknown): number => {
  if (value === "" || value === null || value === undefined) {
    return Number.NaN;
  }
  return Number(value);
};

export function MonitorForm({
  defaultValues,
  isSubmitting,
  serverError,
  submitLabel,
  submittingLabel,
  requireChanges = false,
  onCancel,
  onSubmit,
}: MonitorFormProps) {
  const formId = useId();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<MonitorFormValues>({
    resolver: zodResolver(monitorFormSchema),
    defaultValues,
  });

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  useEffect(() => {
    if (!isDirty || isSubmitting) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, isSubmitting]);

  const currentValues = useWatch({ control });
  const hasNormalizedChanges = (() => {
    if (!requireChanges) {
      return true;
    }

    const currentName = (currentValues.name ?? "").trim();
    const initialName = defaultValues.name.trim();
    const currentDesc = (currentValues.desc ?? "").trim();
    const initialDesc = (defaultValues.desc ?? "").trim();
    const currentSeconds = convertIntervalToSeconds(
      currentValues.intervalValue ?? defaultValues.intervalValue,
      currentValues.intervalUnit ?? defaultValues.intervalUnit,
    );
    const initialSeconds = convertIntervalToSeconds(
      defaultValues.intervalValue,
      defaultValues.intervalUnit,
    );

    return (
      currentName !== initialName ||
      currentDesc !== initialDesc ||
      currentSeconds !== initialSeconds ||
      currentValues.notificationsEnabled !== defaultValues.notificationsEnabled ||
      currentValues.gracePeriod !== defaultValues.gracePeriod
    );
  })();

  const nameId = `${formId}-name`;
  const descId = `${formId}-desc`;
  const intervalValueId = `${formId}-interval-value`;
  const intervalUnitId = `${formId}-interval-unit`;
  const graceId = `${formId}-grace`;
  const graceHelpId = `${formId}-grace-help`;

  return (
    <form autoComplete="off"
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      className="mt-4 space-y-4"
      noValidate
    >
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={nameId}>Monitor name</Label>
        <Input
          id={nameId}
          placeholder="Database Backup…"
          required autoComplete="off"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
          {...register("name")}
        />
        {errors.name && (
          <p
            id={`${nameId}-error`}
            className="text-xs text-destructive"
            role="alert"
          >
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={descId}>
          Description{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <textarea
          id={descId}
          rows={2}
          placeholder="Backs up the primary database…"
          aria-invalid={Boolean(errors.desc)}
          aria-describedby={errors.desc ? `${descId}-error` : undefined}
          className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
          {...register("desc")}
        />
        {errors.desc && (
          <p
            id={`${descId}-error`}
            className="text-xs text-destructive"
            role="alert"
          >
            {errors.desc.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={intervalValueId}>Expected interval</Label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            id={intervalValueId}
            type="number"
            min={1}
            step="any"
            inputMode="decimal"
            aria-invalid={Boolean(errors.intervalValue)}
            aria-describedby={
              errors.intervalValue ? `${intervalValueId}-error` : `${intervalValueId}-help`
            }
            {...register("intervalValue", { setValueAs: parseNumberInput })}
          />
          <select
            id={intervalUnitId}
            aria-label="Interval unit"
            className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            {...register("intervalUnit")}
          >
            {INTERVAL_UNIT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <p id={`${intervalValueId}-help`} className="text-xs text-muted-foreground">
          How often should your job send a heartbeat?
        </p>
        {errors.intervalValue && (
          <p
            id={`${intervalValueId}-error`}
            className="text-xs text-destructive"
            role="alert"
          >
            {errors.intervalValue.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={graceId}>Grace period (seconds)</Label>
        <Input
          id={graceId}
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          aria-invalid={Boolean(errors.gracePeriod)}
          aria-describedby={
            errors.gracePeriod ? `${graceId}-error ${graceHelpId}` : graceHelpId
          }
          {...register("gracePeriod", { setValueAs: parseNumberInput })}
        />
        <p id={graceHelpId} className="text-xs text-muted-foreground">
          Extra time allowed after a missed heartbeat before the monitor goes down.
        </p>
        {errors.gracePeriod && (
          <p
            id={`${graceId}-error`}
            className="text-xs text-destructive"
            role="alert"
          >
            {errors.gracePeriod.message}
          </p>
        )}
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1 size-4 shrink-0 accent-primary"
          disabled={isSubmitting}
          {...register("notificationsEnabled")}
        />
        <span>
          Email notifications
          <span className="mt-1 block text-xs text-muted-foreground">
            Request downtime and recovery emails for your verified account.
            Delivery depends on server configuration.
          </span>
        </span>
      </label>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || (requireChanges && !hasNormalizedChanges)}
        >
          {isSubmitting && <LoaderCircle className="motion-safe:animate-spin" size={16} aria-hidden="true" />}
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
