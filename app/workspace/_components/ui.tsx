/*
 * Shared UI kit for the dashboard. Styles live in app/ui.css (ui-* classes).
 * Use these instead of one-off inline styles so every page looks and behaves
 * the same (hover, focus, disabled, light and dark mode).
 */
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { forwardRef } from "react";

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ── page ─────────────────────────────────────────────── */

export function Page({ narrow, className, ...rest }: HTMLAttributes<HTMLDivElement> & { narrow?: boolean }) {
  return <div className={cx("ui-page", narrow && "ui-page--narrow", className)} {...rest} />;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  meta,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Small status line under the description (badges, dates…). */
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="ui-header">
      <div>
        {eyebrow && <div className="ui-eyebrow">{eyebrow}</div>}
        <h1 className="ui-title">{title}</h1>
        {description && <p className="ui-subtitle">{description}</p>}
        {meta && <div className="ui-header__meta">{meta}</div>}
      </div>
      {actions && <div className="ui-header__actions">{actions}</div>}
    </div>
  );
}

/* ── card ─────────────────────────────────────────────── */

export function Card({
  flush,
  muted,
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { flush?: boolean; muted?: boolean }) {
  return <div className={cx("ui-card", flush && "ui-card--flush", muted && "ui-card--muted", className)} {...rest} />;
}

/* ── button ───────────────────────────────────────────── */

// "muted": a greyed-out button for things that are already done (e.g. "Your current plan").
// "warn": orange, for reversible but serious actions (e.g. suspending a workspace).
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "muted" | "warn";
type ButtonSize = "sm" | "md" | "lg";

export function Button({
  variant = "primary",
  size = "md",
  block,
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; block?: boolean }) {
  return (
    <button
      type={type}
      className={cx("ui-btn", `ui-btn--${variant}`, size !== "md" && `ui-btn--${size}`, block && "ui-btn--block", className)}
      {...rest}
    />
  );
}

/* ── form fields ──────────────────────────────────────── */

// plain: sentence-case bold label (customer pages); default: small capitals (admin pages).
export function Field({
  label,
  hint,
  children,
  className,
  plain,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  plain?: boolean;
}) {
  return (
    <label className={cx("ui-field", className)}>
      {label && <span className={cx("ui-label", plain && "ui-label--plain")}>{label}</span>}
      {children}
      {hint && <div className="ui-hint">{hint}</div>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { code?: boolean }>(
  function Input({ className, code, ...rest }, ref) {
    return <input ref={ref} className={cx("ui-input", code && "ui-input--code", className)} {...rest} />;
  }
);

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx("ui-input", className)} {...rest} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx("ui-input", className)} {...rest} />;
}

export function Checkbox({
  label,
  note,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; note?: ReactNode }) {
  return (
    <label className="ui-check">
      <input type="checkbox" {...rest} />
      <span>
        {label}
        {note && <span className="ui-check__note">{note}</span>}
      </span>
    </label>
  );
}

/* ── badge, notice, stat ──────────────────────────────── */

export type BadgeTone = "green" | "amber" | "red" | "blue" | "grey" | "ink";

export function Badge({ tone = "grey", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`ui-badge ui-badge--${tone}`}>{children}</span>;
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "success" | "error" | "warning";
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("ui-notice", tone !== "info" && `ui-notice--${tone}`, className)} role={tone === "error" ? "alert" : undefined}>
      {children}
    </div>
  );
}

export function StatTile({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) {
  return (
    <Card>
      <div className="ui-stat__label">{label}</div>
      <div className="ui-stat__value">{value}</div>
      {sub && <div className="ui-stat__sub">{sub}</div>}
    </Card>
  );
}

/* ── dialog ───────────────────────────────────────────── */

export function Dialog({
  open,
  onClose,
  children,
  maxWidth = 640,
}: {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  maxWidth?: number;
}) {
  if (!open) return null;
  return (
    <div className="ui-scrim" role="dialog" aria-modal="true" onClick={() => onClose?.()}>
      <div className="ui-card ui-dialog" style={{ maxWidth }} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
