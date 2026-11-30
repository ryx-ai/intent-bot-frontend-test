"use client";

import { PASSWORD_RULES } from "@/lib/passwordRules";

/** Live list of the password rules; each one ticks green as it's met. */
export default function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul
      aria-label="Password rules"
      style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 5 }}
    >
      {PASSWORD_RULES.map((r) => {
        const ok = r.test(password);
        return (
          <li
            key={r.key}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12.5,
              color: ok ? "#047857" : "#64748b",
              transition: "color .15s ease",
            }}
          >
            <span
              aria-hidden
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                flexShrink: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background: ok ? "#10b981" : "transparent",
                border: ok ? "none" : "1.5px solid #cbd5e1",
                transition: "background .15s ease",
              }}
            >
              {ok && (
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              )}
            </span>
            <span>
              {r.label}
              <span className="sr-only">{ok ? " (done)" : " (not yet)"}</span>
            </span>
          </li>
        );
      })}
      <li style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
        Avoid common passwords, easy sequences like 1234, and your name or email.
      </li>
    </ul>
  );
}
