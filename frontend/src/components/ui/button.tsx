import * as React from "react";
import { cn } from "../../lib/utils";

type ButtonVariant =
  | "default"
  | "outline"
  | "secondary"
  | "destructive"
  | "ghost";

type ButtonSize = "default" | "sm" | "icon";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    "bg-primary text-primary-foreground hover:brightness-95 border border-transparent",
  outline:
    "border border-[#404040] bg-card text-foreground hover:bg-muted hover:border-[#666]",
  secondary:
    "bg-secondary text-secondary-foreground border border-border hover:brightness-95",
  destructive:
    "bg-destructive/10 text-destructive border border-destructive/50 hover:bg-destructive/20",
  ghost:
    "border border-transparent text-foreground hover:bg-muted",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "h-9 px-3.5 py-2 text-sm",
  sm: "h-8 px-3 text-xs",
  icon: "h-8 w-8 p-0",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      type = "button",
      ...props
    },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  ),
);

Button.displayName = "Button";
