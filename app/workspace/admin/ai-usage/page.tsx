"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { classifyAdminError } from "@/lib/admin-auth";
import { SkeletonBlock } from "../../_components/Loader";
import { Card, Notice, Page, PageHeader, StatTile } from "../../_components/ui";
import { TwoStepSetupRequired } from "../_components/TwoStepSetupRequired";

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
  prompt_builder: "Generate instructions",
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

function cachedShare(input: number, cached: number) {
  return input ? `${Math.round((cached / input) * 100)}%` : "—";
}

export default function AiUsagePage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<UsageSummary | null>(null);
  const [error, setError] = useState("");
  const [twoStepSetupRequired, setTwoStepSetupRequired] = useState(false);
  const [open, setOpen] = useState<number | null | "none">("none");

  const loadUsage = useCallback(async () => {
    try {
      const d = await api.get<UsageSummary>(`/api/admin/tenants/ai-usage?days=${days}`);
      setData(d);
      setError("");
      setTwoStepSetupRequired(false);
    } catch (e) {
      const classified = classifyAdminError(e, {
        fallback: "Couldn't load AI usage.",
      });
      if (classified.kind === "two_step_setup_required") {
        setData(null);
        setError("");
        setTwoStepSetupRequired(true);
        return;
      }
      setTwoStepSetupRequired(false);
      setError(classified.message);
    }
  }, [days]);

  useEffect(() => {
    // Load AI usage for the selected time window.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadUsage();
  }, [loadUsage]);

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

  return (
    <Page>
      <PageHeader
        eyebrow="Platform"
        title="AI usage"
        description={
          <>
            Tokens each workspace used and what they cost. Owners&apos; test chats are not counted. Prices are Azure&apos;s list
            prices; rupees at ₹{data?.usd_to_inr ?? 88} per dollar.
          </>
        }
        actions={
          !twoStepSetupRequired ? (
            <div className="ui-segmented">
              {PERIODS.map((p) => (
                <button key={p} type="button" className={days === p ? "is-active" : undefined} onClick={() => setDays(p)}>
                  {p} days
                </button>
              ))}
            </div>
          ) : undefined
        }
      />

      {twoStepSetupRequired && <TwoStepSetupRequired onRefresh={loadUsage} />}

      {!twoStepSetupRequired && error && <Notice tone="error">{error}</Notice>}

      {!twoStepSetupRequired && !data && !error && (
        <div style={{ display: "grid", gap: 12 }}>
          <SkeletonBlock height={84} radius={14} />
          <SkeletonBlock height={260} radius={14} />
        </div>
      )}

      {!twoStepSetupRequired && data && totals && (
        <>
          <div className="ui-grid-stats">
            <StatTile label="Total cost" value={rupees(data.total_cost_inr)} sub={dollars(data.total_cost_usd)} />
            <StatTile
              label="Chat replies"
              value={num(totals.replies)}
              sub={totals.replies ? `${rupees(data.total_cost_inr / totals.replies)} per reply, all costs included` : "—"}
            />
            <StatTile
              label="Tokens sent"
              value={num(totals.input)}
              sub={`${totals.input ? Math.round((totals.cached / totals.input) * 100) : 0}% at the cached (discounted) price`}
            />
            <StatTile label="Tokens written" value={num(totals.output)} sub="AI replies and labels" />
          </div>

          <Card flush style={{ overflowX: "auto" }}>
            {data.tenants.length === 0 ? (
              <div style={{ padding: "1.5rem", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                No AI usage recorded in the last {data.days} days yet. Usage is recorded from this update onwards.
              </div>
            ) : (
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Workspace</th>
                    <th className="ui-num">Chat replies</th>
                    <th className="ui-num">Tokens sent</th>
                    <th className="ui-num">Cached</th>
                    <th className="ui-num">Tokens written</th>
                    <th className="ui-num">Per reply</th>
                    <th className="ui-num">Cost</th>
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
                          <td>
                            <span style={{ display: "inline-block", width: 14, color: "var(--text-muted)" }}>{isOpen ? "▾" : "▸"}</span>
                            <span style={{ fontWeight: 600 }}>{t.name}</span>
                            {t.slug && <span style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginLeft: 8 }}>{t.slug}</span>}
                          </td>
                          <td className="ui-num">{num(t.chat_replies)}</td>
                          <td className="ui-num">{num(t.input_tokens)}</td>
                          <td className="ui-num">{cachedShare(t.input_tokens, t.cached_input_tokens)}</td>
                          <td className="ui-num">{num(t.output_tokens)}</td>
                          <td className="ui-num">{t.cost_per_reply_inr != null ? rupees(t.cost_per_reply_inr) : "—"}</td>
                          <td className="ui-num" style={{ fontWeight: 700 }}>{rupees(t.cost_inr)}</td>
                        </tr>
                        {isOpen &&
                          Object.entries(t.features)
                            .sort((a, b) => b[1].cost_usd - a[1].cost_usd)
                            .map(([f, u]) => (
                              <tr key={f} className="ui-table__sub">
                                <td style={{ paddingLeft: "2.2rem" }}>
                                  {FEATURE_LABELS[f] ?? f}
                                  <span style={{ color: "var(--text-muted)", fontSize: "0.76rem", marginLeft: 8 }}>{num(u.calls)} calls</span>
                                </td>
                                <td />
                                <td className="ui-num">{num(u.input_tokens)}</td>
                                <td className="ui-num">{cachedShare(u.input_tokens, u.cached_input_tokens)}</td>
                                <td className="ui-num">{num(u.output_tokens)}</td>
                                <td />
                                <td className="ui-num">{rupees(u.cost_inr)}</td>
                              </tr>
                            ))}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </Page>
  );
}
