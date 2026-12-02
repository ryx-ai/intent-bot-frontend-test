"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { buildSecuritySetupUrl, rememberAdminReturnPath } from "@/lib/admin-auth";
import { Badge, Button, Card } from "../../_components/ui";

const SETUP_STEPS = [
  "Open Security settings.",
  "Connect your authenticator app.",
  "Verify your six-digit code.",
  "Save your recovery codes.",
];

export function TwoStepSetupRequired({
  onRefresh,
}: {
  onRefresh?: () => void | Promise<void>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [refreshing, setRefreshing] = useState(false);

  const currentDestination = () => {
    if (typeof window !== "undefined") {
      return `${window.location.pathname}${window.location.search}`;
    }
    return pathname;
  };

  useEffect(() => {
    rememberAdminReturnPath(currentDestination());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const handleGoToSetup = () => {
    router.push(buildSecuritySetupUrl(currentDestination()));
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
      } else {
        router.refresh();
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Card
      className="ui-card--raised ui-card--warning"
      style={{
        maxWidth: 680,
        display: "grid",
        gap: "1.25rem",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            aria-hidden
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              background: "rgba(245, 158, 11, 0.14)",
              color: "var(--warning)",
              border: "1px solid color-mix(in srgb, #f59e0b 32%, var(--border))",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <rect x="9" y="11" width="6" height="5" rx="1" />
              <path d="M10 11V9a2 2 0 1 1 4 0v2" />
            </svg>
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, letterSpacing: "-0.015em", color: "var(--text-primary)" }}>
              Security setup required
            </h2>
          </div>
        </div>
        <Badge tone="amber">Mandatory for Super Admins</Badge>
      </div>

      <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.6, color: "var(--text-secondary)" }}>
        Your platform administrator account needs Two-Step Verification before you can access this section. This
        additional security layer protects your workspaces, customer information and platform configuration.
      </p>

      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: "1rem 1.15rem",
        }}
      >
        <div className="ui-label" style={{ marginBottom: "0.65rem" }}>
          How to unlock access
        </div>
        <ol
          style={{
            margin: 0,
            paddingLeft: "1.25rem",
            display: "grid",
            gap: "0.45rem",
            fontSize: "0.875rem",
            color: "var(--text-primary)",
            lineHeight: 1.55,
          }}
        >
          {SETUP_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.9rem", flexWrap: "wrap", paddingTop: "0.2rem" }}>
        <Button size="lg" onClick={handleGoToSetup}>
          Set up two-step verification
        </Button>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.84rem", color: "var(--text-secondary)", flexWrap: "wrap" }}>
          <span>Already completed setup?</span>
          <button
            type="button"
            className="ui-link"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            style={{ fontSize: "0.84rem", color: "var(--text-primary)" }}
          >
            {refreshing ? "Refreshing access..." : "Refresh access."}
          </button>
        </div>
      </div>
    </Card>
  );
}
