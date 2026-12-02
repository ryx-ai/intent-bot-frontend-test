"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { api, ApiError } from "@/lib/api";
import { clearAdminReturnPath, peekAdminReturnPath, sanitizeAdminReturnPath } from "@/lib/admin-auth";
import { SkeletonBlock } from "../../_components/Loader";
import { Badge, Button, Card, Field, Input, Notice, Page, PageHeader } from "../../_components/ui";
import type { UserInfo } from "@/lib/types";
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
        <Page>
          <SkeletonBlock height={220} radius={22} />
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
  const [me, setMe] = useState<UserInfo | null>(null);

  useEffect(() => {
    api.get<UserInfo>("/api/auth/me").then(setMe).catch(() => setMe(null));
  }, []);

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
  const codesLeft = status?.recovery_codes_left ?? 0;

  return (
    <Page>
      <div className="sec-wrap">
        <PageHeader
          eyebrow="Platform"
          title="Security"
          description="Keep the platform admin account safe: your password and the code from your phone."
        />

        {mustSetUp && !setup && !recoveryCodes && (
          <Notice tone="warning">
            <strong>Set up two-step sign-in to continue.</strong> Platform admins need it before they can use the admin pages.
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}

        {/* Overview */}
        <div className="sec-overview">
          <div className="sec-tile">
            <span className="sec-tile__icon">{ICONS.user}</span>
            <div style={{ minWidth: 0 }}>
              <div className="sec-tile__label">Signed in as</div>
              <div className="sec-tile__value" title={me?.email}>{me?.email ?? "…"}</div>
            </div>
          </div>
          <div className="sec-tile">
            <span className="sec-tile__icon">{ICONS.phone}</span>
            <div style={{ minWidth: 0 }}>
              <div className="sec-tile__label">Two-step sign-in</div>
              <div className="sec-tile__value">{status ? (status.enabled ? "On · authenticator app" : "Not set up") : "…"}</div>
            </div>
          </div>
          <div className="sec-tile">
            <span className="sec-tile__icon">{ICONS.key}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="sec-tile__label">Recovery codes</div>
              <div className="sec-tile__value">{status?.enabled ? `${codesLeft} of 8 left` : "None yet"}</div>
              <div className="sec-meter"><span style={{ width: `${status?.enabled ? (codesLeft / 8) * 100 : 0}%` }} /></div>
            </div>
          </div>
        </div>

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

        {!status && !error && <SkeletonBlock height={220} radius={22} />}

        {status && !recoveryCodes && (
          <div className="sec-grid">
            {/* Password */}
            <section className="sec-card" aria-labelledby="sec-pw">
              <div className="sec-card__head">
                <span className="sec-card__icon">{ICONS.lock}</span>
                <div>
                  <h2 id="sec-pw" className="sec-card__title">Password</h2>
                  <p className="sec-card__sub">Choose a new password. You&apos;ll need your current one to confirm it&apos;s you.</p>
                </div>
              </div>
              <ChangePasswordForm />
              <div className="sec-divider" />
              <p className="sec-foot">
                Forgot your current password? Sign out and choose <b>Forgot password?</b> on the sign-in page; we&apos;ll email you a link.
              </p>
            </section>

            {/* Two-step */}
            <section className="sec-card" aria-labelledby="sec-2fa">
              <div className="sec-card__head">
                <span className="sec-card__icon">{ICONS.shield}</span>
                <div>
                  <h2 id="sec-2fa" className="sec-card__title">Two-step sign-in</h2>
                  <p className="sec-card__sub">After your password, you type a code from your phone. A stolen password alone can&apos;t get in.</p>
                </div>
                <span className="sec-card__status"><Badge tone={status.enabled ? "green" : "amber"}>{status.enabled ? "On" : "Off"}</Badge></span>
              </div>

              {!status.enabled && !setup && (
                <div>
                  <ol style={{ margin: "0 0 1rem", paddingLeft: "1.3rem", fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.7, listStyle: "decimal" }}>
                    <li>Install an authenticator app: Google Authenticator, Microsoft Authenticator or Authy.</li>
                    <li>Scan the QR code we show you.</li>
                    <li>Type the 6-digit code from the app to finish.</li>
                  </ol>
                  <Button disabled={busy} onClick={() => void startSetup()}>
                    {busy ? "Starting…" : "Set up two-step sign-in"}
                  </Button>
                </div>
              )}

              {setup && (
                <form onSubmit={finishSetup} style={{ display: "grid", gap: "1.1rem" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={setup.qr} alt="QR code for your authenticator app" width={200} height={200} style={{ borderRadius: 14, background: "#fff", padding: 8, border: "1px solid var(--border)" }} />
                  <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    Scan this with your authenticator app. Can&apos;t scan? Add an account by hand with this key:
                    <div className="ui-mono-box" style={{ marginTop: 6, wordBreak: "break-all" }}>{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</div>
                  </div>
                  <Field label="Code from the app">
                    <Input code value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" autoFocus />
                  </Field>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Button type="submit" disabled={busy || code.trim().length !== 6}>{busy ? "Checking…" : "Turn on"}</Button>
                    <Button variant="secondary" onClick={() => setSetup(null)}>Cancel</Button>
                  </div>
                </form>
              )}

              {status.enabled && (
                <>
                  <div className="pw-strength" style={{ gap: 10 }}>
                    <div className="pw-strength__top"><span>Recovery codes left</span><b>{codesLeft} of 8</b></div>
                    <div className="sec-meter" style={{ marginTop: 0 }}><span style={{ width: `${(codesLeft / 8) * 100}%` }} /></div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                      Each code signs you in once if you lose your phone. Get a new set if you&apos;ve used some or can&apos;t find them.
                    </div>
                  </div>
                  {!regenOpen ? (
                    <div>
                      <Button variant="secondary" onClick={() => { setRegenOpen(true); setCode(""); setError(""); }}>
                        Get new recovery codes
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={newRecoveryCodes} style={{ display: "grid", gap: "0.6rem" }}>
                      <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                        Type a code from your app. Your old recovery codes will stop working.
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <Input code value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} placeholder="123456" />
                        <Button type="submit" disabled={busy || code.trim().length !== 6}>{busy ? "Checking…" : "Get new codes"}</Button>
                        <Button variant="secondary" onClick={() => setRegenOpen(false)}>Cancel</Button>
                      </div>
                    </form>
                  )}
                  <div className="sec-divider" />
                  <p className="sec-foot">
                    Lost your phone and your recovery codes? Someone with server access can turn two-step off with{" "}
                    <code>python -m scripts.reset_two_step --email you@example.com</code>
                  </p>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </Page>
  );
}

const ic = (d: React.ReactNode) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const ICONS = {
  lock: ic(<><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  shield: ic(<><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z" /><path d="M9 12l2 2 4-4" /></>),
  user: ic(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  phone: ic(<><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18h2" /></>),
  key: ic(<><circle cx="7.5" cy="15.5" r="4.5" /><path d="M10.7 12.3 20 3M16 7l3 3M14 9l2 2" /></>),
};
