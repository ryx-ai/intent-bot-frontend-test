"use client";

import { Suspense, useState, useEffect, useCallback, FormEvent } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import Script from "next/script";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void | Promise<void>;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: string;
      size?: string;
      width?: string | number;
      text?: string;
      shape?: string;
    }
  ) => void;
}

interface GoogleWindow extends Window {
  google?: {
    accounts?: {
      id?: GoogleAccountsId;
    };
  };
}

export default function AuthPage() {
  return (
    <Suspense fallback={null}>
      <AuthPageInner />
    </Suspense>
  );
}

function AuthPageInner() {
  const { login, signup, googleAuth, verifyTwoStep } = useAuth();
  // Set when the password (or Google) was right and the authenticator code is next.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // ?error=suspended / deleted, read the same way on the server and in the
  // browser (reading window here made the two disagree).
  const searchParams = useSearchParams();
  const [error, setError] = useState(() => {
    const reason = searchParams.get("error");
    if (reason === "suspended") return "This account has been suspended.\nPlease contact support.";
    if (reason === "deleted") return "This account is no longer active.";
    return "";
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setError("");
  }

  const GOOGLE_CLIENT_ID =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    "545089022739-gp76voof01st3vkkcs9o0e66p8kd6htg.apps.googleusercontent.com";

  const initGoogleSignIn = useCallback(() => {
    if (typeof window !== "undefined") {
      const gWin = window as unknown as GoogleWindow;
      const accountsId = gWin.google?.accounts?.id;
      if (accountsId) {
        try {
          accountsId.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: async (response: GoogleCredentialResponse) => {
              if (response?.credential) {
                setLoading(true);
                setError("");
                try {
                  const res = await googleAuth(response.credential);
                  if (res.status === "two_step_required" && res.challenge) {
                    setChallenge(res.challenge);
                    setLoading(false);
                    return;
                  }
                  setSuccess(true);
                } catch (err: unknown) {
                  setLoading(false);
                  if (err instanceof ApiError) {
                    if (err.detail === "tenant_suspended") {
                      setError("This account has been suspended.\nPlease contact support.");
                    } else if (err.detail === "tenant_deleted") {
                      setError("This account is no longer active.");
                    } else {
                      setError(typeof err.detail === "string" ? err.detail : "Google authentication failed.");
                    }
                  } else {
                    setError("Google authentication failed. Please try again.");
                  }
                }
              }
            },
          });

          const btnDiv = document.getElementById("googleBtnContainer");
          if (btnDiv) {
            btnDiv.innerHTML = "";
            // Same width and corners as the email/password fields (Google
            // allows 200-400px wide); dark style in dark mode.
            const fullWidth = Math.max(200, Math.min(400, Math.round(btnDiv.getBoundingClientRect().width || 400)));
            const dark = document.documentElement.getAttribute("data-theme") === "dark";
            accountsId.renderButton(btnDiv, {
              theme: dark ? "filled_black" : "outline",
              size: "large",
              width: String(fullWidth),
              text: mode === "signin" ? "signin_with" : "signup_with",
              shape: "rectangular",
            });
          }
        } catch (e) {
          console.error("Error initializing Google Identity Services:", e);
        }
      }
    }
  }, [GOOGLE_CLIENT_ID, googleAuth, mode]);

  useEffect(() => {
    initGoogleSignIn();
  }, [initGoogleSignIn]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "forgot") {
        await api.post("/api/auth/forgot-password", { email });
        setForgotSent(true);
        setLoading(false);
        return;
      }

      if (mode === "signin") {
        const res = await login(email, password);
        if (res.status === "two_step_required" && res.challenge) {
          setChallenge(res.challenge);
          setCode("");
          setLoading(false);
          return;
        }
      } else {
        await signup(fullName, email, password);
      }
      setSuccess(true);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.detail === "tenant_suspended") {
          setError("This account has been suspended.\nPlease contact support.");
        } else if (err.detail === "tenant_deleted") {
          setError("This account is no longer active.");
        } else if (
          err.status === 409 ||
          err.detail === "Email already in use"
        ) {
          setError("An account with this email already exists.");
        } else if (err.status === 401) {
          setError("Invalid email or password.");
        } else if (err.status === 429) {
          setError("Too many attempts. Please wait a moment and try again.");
        } else if (err.status === 422) {
          setError(typeof err.detail === "string" ? err.detail : "Validation error. Please check your email or password.");
        } else if (err.detail) {
          setError(typeof err.detail === "string" ? err.detail : err.message || "Authentication failed.");
        } else {
          setError("Authentication failed. Please try again.");
        }
      } else {
        setError("Network error. Check your internet connection.");
      }
      setPassword("");
      setLoading(false);
    }
  }

  async function handleCode(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    setError("");
    setLoading(true);
    try {
      await verifyTwoStep(challenge, code);
      setSuccess(true);
    } catch (err) {
      setLoading(false);
      setCode("");
      if (err instanceof ApiError && err.status === 401 && /expired/i.test(String(err.detail))) {
        setChallenge(null);
        setPassword("");
        setError("That took too long. Please sign in again.");
      } else if (err instanceof ApiError && typeof err.detail === "string") {
        setError(err.detail);
      } else {
        setError("Network error. Check your internet connection.");
      }
    }
  }

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={initGoogleSignIn}
      />

      <style>{`
        .lg-wrap {
          --lg-primary: #0d1222; --lg-on-primary: #ffffff; --lg-primary-hover: #1b2236;
          --lg-text: #0b1020; --lg-muted: #6b7387; --lg-faint: #959cad; --lg-label: #2f3648;
          --lg-surface: #ffffff; --lg-side: #f5f6fa; --lg-soft: #eceef5; --lg-line: #e3e6ee;
          --lg-input-bg: #ffffff; --lg-brand: #0b0e16; --lg-ok-soft: #ecfdf5;
          position: relative; isolation: isolate; overflow: hidden; min-height: 100vh;
          display: flex; align-items: center; justify-content: center;
          --lg-halo-1: rgba(109,124,255,.16); --lg-halo-2: rgba(47,191,165,.10); --lg-dots: rgba(11,16,32,.07);
          background:
            radial-gradient(55% 60% at 22% 38%, var(--lg-halo-1), transparent 70%),
            radial-gradient(45% 50% at 82% 70%, var(--lg-halo-2), transparent 70%),
            var(--lg-side);
        }
        [data-theme="dark"] .lg-wrap {
          --lg-primary: #f1f2f6; --lg-on-primary: #0b0d12; --lg-primary-hover: #ffffff;
          --lg-text: #f1f2f6; --lg-muted: #a3a9b8; --lg-faint: #6f7687; --lg-label: #c8ccd6;
          --lg-surface: #11141b; --lg-side: #08090d; --lg-soft: #161a24; --lg-line: #1e232e;
          --lg-input-bg: #0b0d13; --lg-brand: #0b0e16; --lg-ok-soft: rgba(16,185,129,.12);
          --lg-halo-1: rgba(124,140,255,.24); --lg-halo-2: rgba(57,208,180,.12); --lg-dots: rgba(255,255,255,.05);
        }
        /* Scene behind the centred card: logo, product screens and selling points. */
        .lg-scene { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
        .lg-scene::before { content: ""; position: absolute; inset: 0; background-image: radial-gradient(var(--lg-dots) 1px, transparent 1px); background-size: 22px 22px;
          mask-image: radial-gradient(75% 70% at 50% 50%, #000 30%, transparent 85%); -webkit-mask-image: radial-gradient(75% 70% at 50% 50%, #000 30%, transparent 85%); }
        .lg-top { position: absolute; top: 34px; left: 44px; right: 44px; display: flex; align-items: center; justify-content: space-between; gap: 24px; pointer-events: auto; }
        [data-theme="dark"] .lg-top img { filter: invert(1) brightness(1.6); }
        .lg-tagline { font-size: 13px; color: var(--lg-muted); max-width: 440px; text-align: right; }
        .lg-points { position: absolute; left: 0; right: 0; bottom: 30px; display: flex; justify-content: center; gap: 26px; flex-wrap: wrap; font-size: 13px; color: var(--lg-muted); }
        .lg-dev { position: absolute; top: 50%; }
        .lg-dev .bez { position: relative; background: #050607; box-shadow: 0 0 0 1.5px #8a909c, 0 0 0 5px #3a3f4a, 0 0 0 6px #15181e, 0 40px 80px -20px rgba(0,0,0,.6), 0 18px 30px -12px rgba(0,0,0,.45); }
        .lg-dev img { display: block; width: 100%; height: auto; }
        .lg-dev .bez::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(125deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 28%, transparent 45%); }
        /* Mirrored pair: same gap from the card, same height, opposite tilt. */
        .lg-dev--tab { width: 400px; right: calc(50% + 270px); transform: translateY(-50%) rotate(-3deg); }
        .lg-dev--tab .bez { border-radius: 30px; padding: 14px; }
        .lg-dev--tab img { border-radius: 12px; }
        .lg-dev--phone { width: 268px; left: calc(50% + 270px); transform: translateY(-50%) rotate(3deg); }
        .lg-dev--phone .bez { border-radius: 40px; padding: 9px; }
        .lg-dev--phone .scr { border-radius: 32px; overflow: hidden; background: #ffffff; padding-top: 34px; }
        .lg-dev--phone img { border-radius: 0; }
        .lg-dev--phone .island { position: absolute; top: 18px; left: 50%; transform: translateX(-50%); width: 30%; height: 18px; border-radius: 999px; background: #000; z-index: 2; }
        .lg-side { position: relative; z-index: 2; width: 100%; display: flex; align-items: center; justify-content: center; padding: 96px 20px; }
        .lg-card {
          width: 100%; max-width: 440px; padding: 36px 34px; border-radius: 26px;
          background: color-mix(in srgb, var(--lg-surface) 92%, transparent); border: 1px solid var(--lg-line);
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
          box-shadow: 0 1px 0 rgba(255,255,255,.6) inset, 0 30px 80px -28px rgba(11,16,32,.35);
        }
        [data-theme="dark"] .lg-card { box-shadow: 0 1px 0 rgba(255,255,255,.05) inset, 0 40px 100px -30px rgba(0,0,0,.85), 0 0 0 1px rgba(124,140,255,.06); }
        /* Screens sit beside the card, never under it; they shrink with the window. */
        @media (max-width: 1700px) { .lg-dev--tab { width: 360px; right: calc(50% + 260px); } .lg-dev--phone { width: 242px; left: calc(50% + 260px); } }
        @media (max-width: 1460px) { .lg-dev--tab { width: 320px; right: calc(50% + 250px); } .lg-dev--phone { width: 215px; left: calc(50% + 250px); } }
        @media (max-width: 1300px) { .lg-dev--tab { width: 280px; right: calc(50% + 245px); } .lg-dev--phone { width: 188px; left: calc(50% + 245px); } }
        @media (max-width: 1180px), (max-height: 640px) { .lg-dev { display: none; } }
        @media (max-width: 760px) { .lg-tagline { display: none; } .lg-top { top: 22px; left: 20px; right: 20px; } .lg-points { position: static; } }
        .lg-input { width: 100%; box-sizing: border-box; border-radius: 12px; border: 1px solid var(--lg-line); padding: 12px 14px; font-size: 14px; color: var(--lg-text); background: var(--lg-input-bg); outline: none; font-family: inherit; transition: border-color .15s, box-shadow .15s; }
        .lg-input::placeholder { color: var(--lg-faint); }
        .lg-input:focus { border-color: var(--lg-text); box-shadow: 0 0 0 3px color-mix(in srgb, var(--lg-text) 10%, transparent); }
        .lg-label { display: block; font-size: 13px; font-weight: 600; color: var(--lg-label); margin-bottom: 7px; }
        .lg-link { background: none; border: none; padding: 0; cursor: pointer; font-family: inherit; font-size: 13px; font-weight: 600; color: var(--lg-text); }
        .lg-link:hover { text-decoration: underline; }
        .lg-primary { width: 100%; border-radius: 12px; padding: 13px 0; font-size: 14px; font-weight: 600; color: var(--lg-on-primary); border: none; font-family: inherit; transition: background .15s, transform .1s; }
        .lg-primary:hover:not(:disabled) { background: var(--lg-primary-hover) !important; }
        .lg-primary:active:not(:disabled) { transform: scale(.99); }
        .lg-tab { flex: 1; padding: 9px 0; font-size: 13px; font-weight: 600; border-radius: 9px; border: none; cursor: pointer; font-family: inherit; transition: all .15s; }
        @media (max-width: 560px) {
          .lg-wrap { align-items: flex-start; }
          .lg-side { padding: 84px 14px 28px; }
          .lg-card { padding: 28px 22px; border-radius: 22px; }
          .lg-points { display: none; }
        }
      `}</style>

      <div className="lg-wrap">
        {/* Scene: logo, product screens around the card, selling points */}
        <aside className="lg-scene">
          <div className="lg-top">
            <Image
              src="/ferry/svg/ferry-horizontal-black.svg"
              alt="Ferry by RYX AI"
              width={150}
              height={34}
              style={{ width: "auto", height: 32 }}
              priority
            />
            <span className="lg-tagline">An assistant on your website that answers, sells and books.</span>
          </div>

          <div className="lg-dev lg-dev--tab" aria-hidden>
            <div className="bez">
              <Image src="/ferry/showcase/dashboard-tablet.jpg" alt="" width={820} height={1180} priority />
            </div>
          </div>
          <div className="lg-dev lg-dev--phone" aria-hidden>
            <div className="bez">
              <span className="island" />
              <div className="scr">
                <Image src="/ferry/showcase/chat-phone.jpg" alt="" width={540} height={1169} priority />
              </div>
            </div>
          </div>

          <div className="lg-points">
            {["Set up in minutes", "Works on any website", "Free trial, no card"].map((t) => (
              <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {t}
              </span>
            ))}
          </div>
        </aside>

        {/* Form side */}
        <main className="lg-side">
          <div className="lg-card">
            {challenge ? (
              <form onSubmit={handleCode}>
                <div style={{ marginBottom: 22 }}>
                  <h1 style={{ fontSize: 28, fontWeight: 700, color: "var(--lg-text)", letterSpacing: "-0.03em", margin: 0 }}>
                    Two-step sign-in
                  </h1>
                  <p style={{ fontSize: 14, color: "var(--lg-muted)", margin: "8px 0 0", lineHeight: 1.55 }}>
                    {useRecovery
                      ? "Type one of your recovery codes. Each code works once."
                      : "Open your authenticator app and type the 6-digit code for Ferry by RYX AI."}
                  </p>
                </div>
                <label htmlFor="two-step-code" className="lg-label">
                  {useRecovery ? "Recovery code" : "6-digit code"}
                </label>
                <input
                  id="two-step-code"
                  className="lg-input"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode={useRecovery ? "text" : "numeric"}
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={useRecovery ? 12 : 6}
                  placeholder={useRecovery ? "abcde-12345" : "123456"}
                  style={{ fontSize: 22, letterSpacing: useRecovery ? "0.08em" : "0.4em", textAlign: "center" }}
                />
                {error && (
                  <p style={{ margin: "12px 0 0", fontSize: 13, color: "#dc2626", whiteSpace: "pre-line" }}>{error}</p>
                )}
                <button
                  type="submit"
                  className="lg-primary"
                  disabled={loading || code.trim().length < 6}
                  style={{ marginTop: 18, background: "var(--lg-primary)", cursor: loading ? "wait" : "pointer", opacity: loading || code.trim().length < 6 ? 0.6 : 1 }}
                >
                  {loading ? "Checking…" : "Verify and sign in"}
                </button>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
                  <button
                    type="button"
                    className="lg-link"
                    onClick={() => {
                      setUseRecovery(!useRecovery);
                      setCode("");
                      setError("");
                    }}
                  >
                    {useRecovery ? "Use the app code" : "Lost your phone? Use a recovery code"}
                  </button>
                  <button
                    type="button"
                    className="lg-link"
                    style={{ fontWeight: 500, color: "var(--lg-muted)" }}
                    onClick={() => {
                      setChallenge(null);
                      setCode("");
                      setError("");
                      setPassword("");
                    }}
                  >
                    ← Back
                  </button>
                </div>
              </form>
            ) : (
            <>
            <div style={{ marginBottom: 26 }}>
              <h1 style={{ fontSize: 28, fontWeight: 700, color: "var(--lg-text)", letterSpacing: "-0.03em", margin: 0 }}>
                {mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password"}
              </h1>
              <p style={{ fontSize: 14, color: "var(--lg-muted)", margin: "8px 0 0" }}>
                {mode === "signin"
                  ? "Sign in to manage your assistant."
                  : mode === "signup"
                    ? "Start your free trial. No card needed."
                    : "Enter your email and we'll send you a reset link."}
              </p>
            </div>

            {mode !== "forgot" && (
              <>
                {/* Tab Switcher */}
                <div style={{ display: "flex", borderRadius: 12, background: "var(--lg-soft)", padding: 4, marginBottom: 22 }}>
                  {(["signin", "signup"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="lg-tab"
                      onClick={() => setMode(m)}
                      style={{
                        background: mode === m ? "var(--lg-surface)" : "transparent",
                        color: mode === m ? "var(--lg-text)" : "var(--lg-muted)",
                        boxShadow: mode === m ? "0 1px 2px rgba(15,23,42,.08), 0 0 0 1px var(--lg-line)" : "none",
                      }}
                    >
                      {m === "signin" ? "Sign in" : "Sign up"}
                    </button>
                  ))}
                </div>

                {/* Google SSO Container */}
                <div style={{ display: "flex", justifyContent: "center", minHeight: 44 }}>
                  <div id="googleBtnContainer" style={{ width: "100%", display: "flex", justifyContent: "center" }} />
                </div>

                <div style={{ display: "flex", alignItems: "center", margin: "20px 0", color: "var(--lg-faint)", fontSize: 12 }}>
                  <div style={{ flex: 1, height: 1, background: "var(--lg-line)" }} />
                  <span style={{ padding: "0 12px" }}>or with email</span>
                  <div style={{ flex: 1, height: 1, background: "var(--lg-line)" }} />
                </div>
              </>
            )}

            {mode === "forgot" && forgotSent ? (
              <div style={{ textAlign: "center", padding: "6px 0" }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    background: "var(--lg-ok-soft)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 6h16v12H4z" />
                    <path d="m4 7 8 6 8-6" />
                  </svg>
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--lg-text)", margin: "0 0 8px" }}>Check your email</h3>
                <p style={{ fontSize: 13, color: "var(--lg-muted)", lineHeight: 1.6, margin: "0 0 22px" }}>
                  If an account exists for <strong style={{ color: "var(--lg-text)" }}>{email}</strong>, we&apos;ve sent a link to
                  reset your password. Check your inbox and spam folder.
                </p>
                <button
                  type="button"
                  className="lg-primary"
                  onClick={() => {
                    setMode("signin");
                    setForgotSent(false);
                    setError("");
                  }}
                  style={{ background: "var(--lg-primary)", cursor: "pointer" }}
                >
                  Back to sign in
                </button>
              </div>
            ) : (
              /* Auth Form */
              <form onSubmit={handleSubmit}>
                {mode === "signup" && (
                  <div style={{ marginBottom: 16 }}>
                    <label htmlFor="fullName" className="lg-label">
                      Full name
                    </label>
                    <input
                      id="fullName"
                      type="text"
                      className="lg-input"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      required
                      autoComplete="name"
                    />
                  </div>
                )}

                {/* Email Field */}
                <div style={{ marginBottom: 16 }}>
                  <label htmlFor="email" className="lg-label">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    className="lg-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    autoComplete="email"
                  />
                </div>

                {/* Password Field (Only for signin/signup) */}
                {mode !== "forgot" && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
                      <label htmlFor="password" className="lg-label" style={{ marginBottom: 0 }}>
                        Password
                      </label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          className="lg-link"
                          onClick={() => {
                            setMode("forgot");
                            setError("");
                            setForgotSent(false);
                          }}
                          style={{ fontWeight: 500, color: "var(--lg-muted)" }}
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div style={{ position: "relative" }}>
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        className="lg-input"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === "signup" ? "8+ characters, letters and numbers" : "Your password"}
                        required
                        minLength={mode === "signup" ? 8 : undefined}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"}
                        style={{ paddingRight: 44 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        style={{
                          position: "absolute",
                          right: 8,
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          color: "var(--lg-muted)",
                          cursor: "pointer",
                          padding: 6,
                          display: "flex",
                          borderRadius: 8,
                        }}
                      >
                        {showPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4.1M6.1 6.1A17 17 0 0 0 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4-.9" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                            <circle cx="12" cy="12" r="2.6" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    style={{
                      margin: "0 0 16px",
                      fontSize: 13,
                      color: "#ef4444",
                      background: "rgba(239, 68, 68, 0.08)",
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                    }}
                  >
                    {error}
                  </p>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  className="lg-primary"
                  disabled={loading}
                  style={{
                    background: success ? "#10b981" : "var(--lg-primary)",
                    cursor: loading ? "not-allowed" : "pointer",
                    opacity: loading ? 0.7 : 1,
                    boxShadow: "0 1px 2px rgba(15,23,42,.1), 0 8px 20px rgba(15,23,42,.12)",
                  }}
                >
                  {success
                    ? "Redirecting..."
                    : loading
                      ? mode === "signin"
                        ? "Signing in..."
                        : mode === "signup"
                          ? "Creating account..."
                          : "Sending link..."
                      : mode === "signin"
                        ? "Sign in"
                        : mode === "signup"
                          ? "Create account"
                          : "Send reset link"}
                </button>

                {/* Back to Sign In button for forgot mode */}
                {mode === "forgot" && (
                  <div style={{ textAlign: "center", marginTop: 16 }}>
                    <button
                      type="button"
                      className="lg-link"
                      onClick={() => {
                        setMode("signin");
                        setError("");
                      }}
                      style={{ fontWeight: 500, color: "var(--lg-muted)" }}
                    >
                      ← Back to sign in
                    </button>
                  </div>
                )}
              </form>
            )}
            </>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
