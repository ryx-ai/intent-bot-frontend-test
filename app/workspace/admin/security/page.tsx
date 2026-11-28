"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { api, ApiError } from "@/lib/api";
import { SkeletonBlock } from "../../_components/Loader";

interface Status {
  required: boolean;
  enabled: boolean;
  done_this_session: boolean;
  recovery_codes_left: number;
}

const card: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 14,
  background: "var(--bg-card)",
  padding: "1.3rem 1.4rem",
};
const primaryBtn: React.CSSProperties = {
  padding: "0.65rem 1.2rem",
  borderRadius: 10,
  border: "none",
  background: "var(--ink)",
  color: "#fff",
  fontWeight: 600,
  fontSize: "0.88rem",
  cursor: "pointer",
};
const secondaryBtn: React.CSSProperties = {
  padding: "0.6rem 1.1rem",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "var(--bg-card)",
  color: "var(--text-primary)",
  fontWeight: 600,
  fontSize: "0.85rem",
  cursor: "pointer",
};
const codeInput: React.CSSProperties = {
  width: 180,
  padding: "0.6rem 0.8rem",
  fontSize: "1.3rem",
  letterSpacing: "0.35em",
  textAlign: "center",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "var(--bg)",
  color: "var(--text-primary)",
};

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError && typeof err.detail === "string" ? err.detail : fallback;
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");
  return (
    <div style={{ ...card, borderColor: "color-mix(in srgb, #f59e0b 45%, var(--border))", display: "grid", gap: "0.8rem" }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: "1rem" }}>Save your recovery codes</div>
        <p style={{ margin: "0.3rem 0 0", fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
          If you lose your phone, each code lets you sign in once. Keep them somewhere safe, like a password manager.
          They won&apos;t be shown again.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, max-content)", gap: "0.45rem 2rem", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "1rem", padding: "0.9rem 1rem", borderRadius: 10, background: "var(--bg-surface)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
        {codes.map((c) => <span key={c}>{c}</span>)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          style={secondaryBtn}
          onClick={() => {
            void navigator.clipboard.writeText(text).then(() => setCopied(true));
          }}
        >
          {copied ? "Copied" : "Copy codes"}
        </button>
        <button
          type="button"
          style={secondaryBtn}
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
        </button>
      </div>
    </div>
  );
}

export default function SecurityPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState<{ secret: string; link: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [regenOpen, setRegenOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatus(await api.get<Status>("/api/auth/two-step/status"));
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
    <div style={{ width: "100%", padding: "1.5rem 2rem", boxSizing: "border-box", maxWidth: 900, margin: "0 auto", display: "flex", flexDirection: "column", gap: "1rem", color: "var(--text-primary)", fontFamily: "'Inter', sans-serif" }}>
      <div>
        <div style={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "0.3rem" }}>Platform</div>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>Security</h1>
        <p style={{ margin: "0.3rem 0 0", fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
          Two-step sign-in: after your password, you also type a code from an authenticator app on your phone. A stolen
          password alone can&apos;t get into the platform admin.
        </p>
      </div>

      {mustSetUp && !setup && !recoveryCodes && (
        <div style={{ ...card, borderColor: "color-mix(in srgb, #f59e0b 45%, var(--border))", fontSize: "0.88rem", lineHeight: 1.5 }}>
          <strong>Set this up to continue.</strong> Platform admins need two-step sign-in before they can use the admin pages.
        </div>
      )}

      {error && <div style={{ ...card, padding: "0.75rem 1rem", color: "#dc2626", fontSize: "0.86rem" }}>{error}</div>}

      {recoveryCodes && (
        <>
          <RecoveryCodes codes={recoveryCodes} />
          <div>
            <button type="button" style={primaryBtn} onClick={() => router.push("/workspace/admin/tenants")}>
              I&apos;ve saved them, continue
            </button>
          </div>
        </>
      )}

      {!status && !error && <SkeletonBlock height={160} radius={14} />}

      {status && !recoveryCodes && (
        <div style={{ ...card, display: "grid", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: "1rem" }}>Two-step sign-in</div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: 2 }}>
                {status.enabled
                  ? `On. ${status.recovery_codes_left} of 8 recovery codes left.`
                  : "Not set up yet."}
              </div>
            </div>
            <span style={{ fontSize: "0.75rem", fontWeight: 650, padding: "3px 10px", borderRadius: 999, color: status.enabled ? "#059669" : "#b45309", background: status.enabled ? "rgba(16,185,129,.12)" : "rgba(245,158,11,.14)" }}>
              {status.enabled ? "On" : "Off"}
            </span>
          </div>

          {!status.enabled && !setup && (
            <div>
              <ol style={{ margin: "0 0 1rem", paddingLeft: "1.2rem", fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.7 }}>
                <li>Install an authenticator app on your phone: Google Authenticator, Microsoft Authenticator or Authy.</li>
                <li>Scan the QR code we show you.</li>
                <li>Type the 6-digit code from the app to finish.</li>
              </ol>
              <button type="button" style={primaryBtn} disabled={busy} onClick={() => void startSetup()}>
                {busy ? "Starting…" : "Set up two-step sign-in"}
              </button>
            </div>
          )}

          {setup && (
            <form onSubmit={finishSetup} style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "1.4rem", alignItems: "start" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} style={{ borderRadius: 12, background: "#fff", padding: 6, border: "1px solid var(--border)" }} />
              <div style={{ display: "grid", gap: "0.8rem" }}>
                <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                  Scan this with your authenticator app. Can&apos;t scan? Add an account by hand with this key:
                  <div style={{ marginTop: 6, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.85rem", wordBreak: "break-all", padding: "0.5rem 0.7rem", borderRadius: 8, background: "var(--bg-surface)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
                    {setup.secret.replace(/(.{4})/g, "$1 ").trim()}
                  </div>
                </div>
                <label style={{ fontSize: "0.8rem", fontWeight: 650 }}>
                  Code from the app
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    autoFocus
                    style={{ ...codeInput, display: "block", marginTop: 6 }}
                  />
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="submit" style={{ ...primaryBtn, opacity: code.trim().length === 6 ? 1 : 0.6 }} disabled={busy || code.trim().length !== 6}>
                    {busy ? "Checking…" : "Turn on"}
                  </button>
                  <button type="button" style={secondaryBtn} onClick={() => setSetup(null)}>Cancel</button>
                </div>
              </div>
            </form>
          )}

          {status.enabled && (
            <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
              {!regenOpen ? (
                <button type="button" style={secondaryBtn} onClick={() => { setRegenOpen(true); setCode(""); setError(""); }}>
                  Get new recovery codes
                </button>
              ) : (
                <form onSubmit={newRecoveryCodes} style={{ display: "grid", gap: "0.6rem" }}>
                  <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                    Type a code from your app. Your old recovery codes will stop working.
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} placeholder="123456" style={codeInput} />
                    <button type="submit" style={primaryBtn} disabled={busy || code.trim().length !== 6}>
                      {busy ? "Checking…" : "Get new codes"}
                    </button>
                    <button type="button" style={secondaryBtn} onClick={() => setRegenOpen(false)}>Cancel</button>
                  </div>
                </form>
              )}
              <p style={{ margin: "0.9rem 0 0", fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
                Lost your phone and your recovery codes? Someone with server access can turn it off with
                <code style={{ marginLeft: 4 }}>python -m scripts.reset_two_step --email you@example.com</code>.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
