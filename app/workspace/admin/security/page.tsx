"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { api, ApiError } from "@/lib/api";
import { clearAdminReturnPath, peekAdminReturnPath, sanitizeAdminReturnPath } from "@/lib/admin-auth";
import { SkeletonBlock } from "../../_components/Loader";
import { Badge, Button, Card, Field, Input, Notice, Page, PageHeader } from "../../_components/ui";
import ChangePasswordForm from "../../_components/ChangePasswordForm";

interface Status {
  required: boolean;
  enabled: boolean;
  done_this_session: boolean;
  recovery_codes_left: number;
}

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError && typeof err.detail === "string" ? err.detail : fallback;
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");
  return (
    <Card className="ui-card--warning" style={{ display: "grid", gap: "0.8rem", padding: "1.3rem 1.4rem" }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: "1rem" }}>Save your recovery codes</div>
        <p style={{ margin: "0.3rem 0 0", fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
          If you lose your phone, each code lets you sign in once. Keep them somewhere safe, like a password manager.
          They won&apos;t be shown again.
        </p>
      </div>
      <div className="ui-mono-box" style={{ display: "grid", gridTemplateColumns: "repeat(2, max-content)", gap: "0.45rem 2rem", fontSize: "1rem", padding: "0.9rem 1rem" }}>
        {codes.map((c) => <span key={c}>{c}</span>)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}>
          {copied ? "Copied" : "Copy codes"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            const blob = new Blob([`Ferry by RYX AI - recovery codes\n\n${text}\n`], { type: "text/plain" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "ferry-recovery-codes.txt";
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          Download
        </Button>
      </div>
    </Card>
  );
}

export default function SecurityPage() {
  return (
    <Suspense
      fallback={
        <Page narrow>
          <SkeletonBlock height={160} radius={14} />
        </Page>
      }
    >
      <SecurityPageInner />
    </Suspense>
  );
}

function SecurityPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState<{ secret: string; link: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [regenOpen, setRegenOpen] = useState(false);
  const [storedReturnPath] = useState<string | null>(() => peekAdminReturnPath());

  const nextParam = searchParams.get("next");
  const returnDestination = sanitizeAdminReturnPath(nextParam ?? storedReturnPath);

  const load = useCallback(async () => {
    try {
      const nextStatus = await api.get<Status>("/api/auth/two-step/status");
      setStatus(nextStatus);
      if (nextStatus.enabled) {
        clearAdminReturnPath();
      }
    } catch (err) {
      setError(errorText(err, "Couldn't load your sign-in settings."));
    }
  }, []);

  useEffect(() => {
    // Initial load of the two-step status from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function startSetup() {
    setBusy(true);
    setError("");
    try {
      const res = await api.post<{ secret: string; link: string }>("/api/auth/two-step/setup");
      const qr = await QRCode.toDataURL(res.link, { margin: 1, width: 220, errorCorrectionLevel: "M" });
      setSetup({ ...res, qr });
      setCode("");
    } catch (err) {
      setError(errorText(err, "Couldn't start the setup. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function finishSetup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.post<{ recovery_codes: string[] }>("/api/auth/two-step/enable", { code });
      setRecoveryCodes(res.recovery_codes);
      setSetup(null);
      setCode("");
      await load();
    } catch (err) {
      setError(errorText(err, "That code didn't match. Try the newest code from your app."));
    } finally {
      setBusy(false);
    }
  }

  async function newRecoveryCodes(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.post<{ recovery_codes: string[] }>("/api/auth/two-step/recovery-codes", { code });
      setRecoveryCodes(res.recovery_codes);
      setRegenOpen(false);
      setCode("");
      await load();
    } catch (err) {
      setError(errorText(err, "That code didn't work. Use the newest code from your app."));
    } finally {
      setBusy(false);
    }
  }

  const mustSetUp = status && status.required && !status.enabled;

  return (
    <Page narrow>
      <PageHeader
        eyebrow="Platform"
        title="Security"
        description={
          <>
            Two-step sign-in: after your password, you also type a code from an authenticator app on your phone. A stolen
            password alone can&apos;t get into the platform admin.
          </>
        }
      />

      {mustSetUp && !setup && !recoveryCodes && (
        <Notice tone="warning">
          <strong>Set this up to continue.</strong> Platform admins need two-step sign-in before they can use the admin pages.
        </Notice>
      )}

      {error && <Notice tone="error">{error}</Notice>}

      {recoveryCodes && (
        <>
          <RecoveryCodes codes={recoveryCodes} />
          <div>
            <Button
              onClick={() => {
                clearAdminReturnPath();
                router.push(returnDestination);
              }}
            >
              I&apos;ve saved them, continue
            </Button>
          </div>
        </>
      )}

      {!status && !error && <SkeletonBlock height={160} radius={14} />}

      {status && !recoveryCodes && (
        <Card style={{ display: "grid", gap: "1rem", padding: "1.3rem 1.4rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: "1rem" }}>Two-step sign-in</div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: 2 }}>
                {status.enabled ? `On. ${status.recovery_codes_left} of 8 recovery codes left.` : "Not set up yet."}
              </div>
            </div>
            <Badge tone={status.enabled ? "green" : "amber"}>{status.enabled ? "On" : "Off"}</Badge>
          </div>

          {!status.enabled && !setup && (
            <div>
              <ol style={{ margin: "0 0 1rem", paddingLeft: "1.2rem", fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.7 }}>
                <li>Install an authenticator app on your phone: Google Authenticator, Microsoft Authenticator or Authy.</li>
                <li>Scan the QR code we show you.</li>
                <li>Type the 6-digit code from the app to finish.</li>
              </ol>
              <Button disabled={busy} onClick={() => void startSetup()}>
                {busy ? "Starting…" : "Set up two-step sign-in"}
              </Button>
            </div>
          )}

          {setup && (
            <form onSubmit={finishSetup} style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "1.4rem", alignItems: "start" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} style={{ borderRadius: 12, background: "#fff", padding: 6, border: "1px solid var(--border)" }} />
              <div style={{ display: "grid", gap: "0.8rem" }}>
                <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                  Scan this with your authenticator app. Can&apos;t scan? Add an account by hand with this key:
                  <div className="ui-mono-box" style={{ marginTop: 6, wordBreak: "break-all" }}>
                    {setup.secret.replace(/(.{4})/g, "$1 ").trim()}
                  </div>
                </div>
                <Field label="Code from the app">
                  <Input
                    code
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    autoFocus
                  />
                </Field>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button type="submit" disabled={busy || code.trim().length !== 6}>
                    {busy ? "Checking…" : "Turn on"}
                  </Button>
                  <Button variant="secondary" onClick={() => setSetup(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </form>
          )}

          {status.enabled && (
            <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
              {!regenOpen ? (
                <Button variant="secondary" onClick={() => { setRegenOpen(true); setCode(""); setError(""); }}>
                  Get new recovery codes
                </Button>
              ) : (
                <form onSubmit={newRecoveryCodes} style={{ display: "grid", gap: "0.6rem" }}>
                  <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                    Type a code from your app. Your old recovery codes will stop working.
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <Input code value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} placeholder="123456" />
                    <Button type="submit" disabled={busy || code.trim().length !== 6}>
                      {busy ? "Checking…" : "Get new codes"}
                    </Button>
                    <Button variant="secondary" onClick={() => setRegenOpen(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
              <p style={{ margin: "0.9rem 0 0", fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
                Lost your phone and your recovery codes? Someone with server access can turn it off with
                <code style={{ marginLeft: 4 }}>python -m scripts.reset_two_step --email you@example.com</code>.
              </p>
            </div>
          )}
        </Card>
      )}
      <Card style={{ display: "grid", gap: "1rem", padding: "1.3rem 1.4rem", maxWidth: 520 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "1rem" }}>Password</div>
          <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: 2 }}>
            Change your password here. You&apos;ll need your current one.
          </div>
        </div>
        <ChangePasswordForm />
      </Card>
    </Page>
  );
}
