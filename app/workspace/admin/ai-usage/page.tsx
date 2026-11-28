"use client";

import { Fragment, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { SkeletonBlock } from "../../_components/Loader";

interface FeatureUsage {
  calls: number;
  input_tokens: number;
  cached_input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  cost_inr: number;
}

interface TenantUsage {
  tenant_id: number | null;
  name: string;
  slug: string;
  calls: number;
  input_tokens: number;
  cached_input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  cost_inr: number;
  chat_replies: number;
  cost_per_reply_inr: number | null;
  features: Record<string, FeatureUsage>;
}

interface UsageSummary {
  days: number;
  usd_to_inr: number;
  total_cost_usd: number;
  total_cost_inr: number;
  tenants: TenantUsage[];
}

const FEATURE_LABELS: Record<string, string> = {
  chat_reply: "Chat replies",
  chat_search: "Knowledge search",
  knowledge_indexing: "Reading websites & files",
  product_indexing: "Reading shop products",
  slide_tagging: "Reading PDF pages",
  starter_questions: "Suggested questions",
  prompt_summary: "Business summary",
  rule_writer: "Rule writer",
  metric_writer: "Tracking writer",
};

const PERIODS = [7, 30, 90];

function num(n: number) {
  return n.toLocaleString("en-IN");
}

function dollars(n: number) {
  // Small amounts are normal here, so show enough decimals to see them.
  const d = n > 0 && n < 1 ? 4 : 2;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}

function rupees(n: number) {
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const card: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 14,
  background: "var(--bg-card)",
  padding: "1rem 1.1rem",
};

const th: React.CSSProperties = {
  textAlign: "left",
  fontSize: "0.72rem",
  fontWeight: 700,
  letterSpacing: "0.05em",
  textTransform: "uppercase",
  color: "var(--text-muted)",
  padding: "0.6rem 0.75rem",
  borderBottom: "1px solid var(--border)",
  whiteSpace: "nowrap",
};

const td: React.CSSProperties = {
  padding: "0.65rem 0.75rem",
  borderBottom: "1px solid var(--border)",
  fontSize: "0.86rem",
  color: "var(--text-primary)",
  whiteSpace: "nowrap",
};

export default function AiUsagePage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<UsageSummary | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null | "none">("none");

  useEffect(() => {
    let alive = true;
    api
      .get<UsageSummary>(`/api/admin/tenants/ai-usage?days=${days}`)
      .then((d) => {
        if (alive) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => {
        if (alive) setError(e instanceof ApiError && typeof e.detail === "string" ? e.detail : "Couldn't load AI usage.");
      });
    return () => {
      alive = false;
    };
  }, [days]);

  const totals = data?.tenants.reduce(
    (acc, t) => {
      acc.replies += t.chat_replies;
      acc.input += t.input_tokens;
      acc.cached += t.cached_input_tokens;
      acc.output += t.output_tokens;
      return acc;
    },
    { replies: 0, input: 0, cached: 0, output: 0 }
  );
  const cachedShare = totals && totals.input ? Math.round((totals.cached / totals.input) * 100) : 0;

  return (
    <div
      style={{
        width: "100%",
        padding: "1.5rem 2rem",
        boxSizing: "border-box",
        maxWidth: 1400,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
        color: "var(--text-primary)",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "0.3rem" }}>
            Platform
          </div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>AI usage</h1>
          <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.9rem", color: "var(--text-secondary)", maxWidth: 820, lineHeight: 1.5 }}>
            Tokens each workspace used and what they cost. Owners&apos; test chats are not counted.
            Prices are Azure&apos;s list prices; rupees at ₹{data?.usd_to_inr ?? 88} per dollar.
          </p>
        </div>
        <div style={{ display: "inline-flex", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDays(p)}
              style={{
                padding: "0.45rem 0.9rem",
                border: "none",
                cursor: "pointer",
                fontSize: "0.82rem",
                fontWeight: 600,
                background: days === p ? "var(--accent)" : "var(--bg-card)",
                color: days === p ? "var(--bg)" : "var(--text-secondary)",
              }}
            >
              {p} days
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div style={{ ...card, color: "#dc2626", borderColor: "color-mix(in srgb, #dc2626 35%, var(--border))" }}>{error}</div>
      )}

      {!data && !error && (
        <div style={{ display: "grid", gap: 12 }}>
          <SkeletonBlock height={84} radius={14} />
          <SkeletonBlock height={260} radius={14} />
        </div>
      )}

      {data && totals && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
            {[
              { label: "Total cost", value: rupees(data.total_cost_inr), sub: dollars(data.total_cost_usd) },
              { label: "Chat replies", value: num(totals.replies), sub: totals.replies ? `${rupees(data.total_cost_inr / totals.replies)} per reply, all costs included` : "—" },
              { label: "Tokens sent", value: num(totals.input), sub: `${cachedShare}% at the cached (discounted) price` },
              { label: "Tokens written", value: num(totals.output), sub: "AI replies and labels" },
            ].map((k) => (
              <div key={k.label} style={card}>
                <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)" }}>{k.label}</div>
                <div style={{ fontSize: "1.45rem", fontWeight: 700, marginTop: 4, letterSpacing: "-0.01em" }}>{k.value}</div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", marginTop: 2 }}>{k.sub}</div>
              </div>
            ))}
          </div>

          <div style={{ ...card, padding: 0, overflowX: "auto" }}>
            {data.tenants.length === 0 ? (
              <div style={{ padding: "1.5rem", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                No AI usage recorded in the last {data.days} days yet. Usage is recorded from this update onwards.
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={th}>Workspace</th>
                    <th style={{ ...th, textAlign: "right" }}>Chat replies</th>
                    <th style={{ ...th, textAlign: "right" }}>Tokens sent</th>
                    <th style={{ ...th, textAlign: "right" }}>Cached</th>
                    <th style={{ ...th, textAlign: "right" }}>Tokens written</th>
                    <th style={{ ...th, textAlign: "right" }}>Per reply</th>
                    <th style={{ ...th, textAlign: "right" }}>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tenants.map((t) => {
                    const isOpen = open === t.tenant_id;
                    return (
                      <Fragment key={String(t.tenant_id)}>
                        <tr
                          onClick={() => setOpen(isOpen ? "none" : t.tenant_id)}
                          style={{ cursor: "pointer", background: isOpen ? "var(--bg-surface)" : undefined }}
                        >
                          <td style={td}>
                            <span style={{ display: "inline-block", width: 14, color: "var(--text-muted)" }}>{isOpen ? "▾" : "▸"}</span>
                            <span style={{ fontWeight: 600 }}>{t.name}</span>
                            {t.slug && <span style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginLeft: 8 }}>{t.slug}</span>}
                          </td>
                          <td style={{ ...td, textAlign: "right" }}>{num(t.chat_replies)}</td>
                          <td style={{ ...td, textAlign: "right" }}>{num(t.input_tokens)}</td>
                          <td style={{ ...td, textAlign: "right" }}>
                            {t.input_tokens ? `${Math.round((t.cached_input_tokens / t.input_tokens) * 100)}%` : "—"}
                          </td>
                          <td style={{ ...td, textAlign: "right" }}>{num(t.output_tokens)}</td>
                          <td style={{ ...td, textAlign: "right" }}>{t.cost_per_reply_inr != null ? rupees(t.cost_per_reply_inr) : "—"}</td>
                          <td style={{ ...td, textAlign: "right", fontWeight: 700 }}>{rupees(t.cost_inr)}</td>
                        </tr>
                        {isOpen &&
                          Object.entries(t.features)
                            .sort((a, b) => b[1].cost_usd - a[1].cost_usd)
                            .map(([f, u]) => (
                              <tr key={f} style={{ background: "var(--bg-surface)" }}>
                                <td style={{ ...td, paddingLeft: "2.2rem", color: "var(--text-secondary)" }}>
                                  {FEATURE_LABELS[f] ?? f}
                                  <span style={{ color: "var(--text-muted)", fontSize: "0.76rem", marginLeft: 8 }}>{num(u.calls)} calls</span>
                                </td>
                                <td style={td} />
                                <td style={{ ...td, textAlign: "right", color: "var(--text-secondary)" }}>{num(u.input_tokens)}</td>
                                <td style={{ ...td, textAlign: "right", color: "var(--text-secondary)" }}>
                                  {u.input_tokens ? `${Math.round((u.cached_input_tokens / u.input_tokens) * 100)}%` : "—"}
                                </td>
                                <td style={{ ...td, textAlign: "right", color: "var(--text-secondary)" }}>{num(u.output_tokens)}</td>
                                <td style={td} />
                                <td style={{ ...td, textAlign: "right", color: "var(--text-secondary)" }}>{rupees(u.cost_inr)}</td>
                              </tr>
                            ))}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
