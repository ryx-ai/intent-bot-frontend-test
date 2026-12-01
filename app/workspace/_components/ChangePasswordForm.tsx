"use client";

import { FormEvent, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { passwordMeetsRules, PASSWORD_MIN_LENGTH } from "@/lib/passwordRules";
import PasswordChecklist from "../../_components/PasswordChecklist";
import { Button, Field, Input, Notice } from "./ui";

/** Change your password while signed in: current password + new one (no email needed). */
export default function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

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
    return <Notice tone="success">Your password has been changed. Use the new one next time you sign in.</Notice>;
  }

  const type = show ? "text" : "password";
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "0.85rem" }}>
      <Field label="Current password">
        <Input type={type} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      </Field>
      <Field label="New password">
        <Input
          type={type}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          required
        />
        <PasswordChecklist password={next} />
      </Field>
      <Field label="Type the new password again">
        <Input type={type} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
      </Field>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", color: "var(--text-secondary)" }}>
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <div>
        <Button type="submit" disabled={saving || !current || !next || !again}>
          {saving ? "Saving…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
