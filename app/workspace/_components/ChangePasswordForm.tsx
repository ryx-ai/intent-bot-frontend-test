"use client";

import { FormEvent, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { PASSWORD_RULES, passwordMeetsRules } from "@/lib/passwordRules";
import { Button, Notice } from "./ui";

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="4" y="11" width="16" height="10" rx="2.5" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
const KeyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="7.5" cy="15.5" r="4.5" />
    <path d="M10.7 12.3 20 3M16 7l3 3M14 9l2 2" />
  </svg>
);
const Check = ({ size = 10 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

function Eye({ open }: { open: boolean }) {
  return open ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4.1M6.1 6.1A17 17 0 0 0 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4-.9" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}

function PasswordInput({
  id, label, value, onChange, autoComplete, icon, state,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  autoComplete: string; icon: React.ReactNode; state?: "good" | "bad";
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw-field">
      <label className="pw-field__label" htmlFor={id}>{label}</label>
      <div className="pw-input">
        <span className="pw-input__icon">{icon}</span>
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className={state === "good" ? "is-good" : state === "bad" ? "is-bad" : undefined}
          required
        />
        <button type="button" className="pw-input__eye" onClick={() => setShow((s) => !s)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
          <Eye open={show} />
        </button>
      </div>
    </div>
  );
}

// 0-4: how strong the new password looks (the server makes the final call).
function strength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "Start typing", color: "var(--bg-hover)" };
  const met = PASSWORD_RULES.filter((r) => r.test(pw)).length;
  let score = met <= 2 ? 1 : met <= 4 ? 2 : 3;
  if (met === PASSWORD_RULES.length && pw.length >= 14 && new Set(pw).size >= 10) score = 4;
  return [
    { score: 0, label: "Start typing", color: "var(--bg-hover)" },
    { score: 1, label: "Weak", color: "#ef4444" },
    { score: 2, label: "Fair", color: "#f59e0b" },
    { score: 3, label: "Good", color: "#10b981" },
    { score: 4, label: "Strong", color: "#059669" },
  ][score];
}

/** Change your password while signed in: current password + new one (no email needed). */
export default function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const s = strength(next);
  const matches = again.length > 0 && again === next;
  const ready = !!current && passwordMeetsRules(next) && matches;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!passwordMeetsRules(next)) {
      setError("Your new password doesn't meet all the rules yet.");
      return;
    }
    if (next !== again) {
      setError("The two new passwords don't match.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/auth/change-password", { current_password: current, new_password: next });
      setDone(true);
      setCurrent("");
      setNext("");
      setAgain("");
      onDone?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't change the password. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="pw-done" role="status">
        <span className="pw-done__icon"><Check size={16} /></span>
        <div>
          <b>Password updated</b>
          <span>Use your new password the next time you sign in.</span>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="pw-form">
      <PasswordInput id="pw-current" label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" icon={<LockIcon />} />
      <PasswordInput
        id="pw-new"
        label="New password"
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        icon={<KeyIcon />}
        state={next ? (passwordMeetsRules(next) ? "good" : undefined) : undefined}
      />

      <div className="pw-strength" aria-live="polite">
        <div className="pw-strength__top">
          <span>Password strength</span>
          <b style={{ color: s.score ? s.color : "var(--text-muted)" }}>{s.label}</b>
        </div>
        <div className="pw-strength__bars" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span key={i} style={{ background: i <= s.score ? s.color : undefined }} />
          ))}
        </div>
        <ul className="pw-rules" aria-label="Password rules">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(next);
            return (
              <li key={r.key} className={ok ? "is-met" : undefined}>
                <i>{ok && <Check size={9} />}</i>
                {r.label}
              </li>
            );
          })}
          <li className="pw-rules__note">Avoid common passwords, easy sequences like 1234, and your name or email.</li>
        </ul>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <PasswordInput
          id="pw-again"
          label="Confirm new password"
          value={again}
          onChange={setAgain}
          autoComplete="new-password"
          icon={<KeyIcon />}
          state={again ? (matches ? "good" : "bad") : undefined}
        />
        {again && (
          <div className={`pw-match ${matches ? "is-ok" : "is-no"}`}>
            {matches ? <><Check size={11} /> Passwords match</> : "Passwords don't match yet"}
          </div>
        )}
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      <div className="pw-actions">
        <Button type="submit" size="lg" disabled={saving || !ready}>
          {saving ? "Updating…" : "Update password"}
        </Button>
        {(current || next || again) && !saving && (
          <Button
            variant="ghost"
            onClick={() => {
              setCurrent("");
              setNext("");
              setAgain("");
              setError("");
            }}
          >
            Clear
          </Button>
        )}
      </div>
    </form>
  );
}
