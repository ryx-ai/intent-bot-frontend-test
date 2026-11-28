"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { SkeletonBlock } from "../../_components/Loader";
import { ConfirmDialog } from "../../_components/ConfirmDialog";

interface Plan {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  price_inr: number;
  billing_cycle: string;
  trial_days: number;
  is_active: boolean;
  is_default_trial: boolean;
  max_kb_files: number;
  max_monthly_messages: number;
  max_products: number;
  ai_helper_daily_limit: number;
  allow_widget_embed: boolean;
  features: string[];
  customer_count?: number | null;
}

// Feature switches the platform checks (others can still be listed as text).
const FEATURES: { code: string; label: string; note: string }[] = [
  { code: "embed_widget", label: "Chat box on their website", note: "Without it the chat can't be added to a site" },
  { code: "kb_upload", label: "Upload knowledge files", note: "PDF and Word files" },
  { code: "agent_config", label: "Set up how the assistant behaves", note: "Shown on the plan card" },
  { code: "custom_branding", label: "Own colours and branding", note: "Also lets them hide “Powered by RYX AI”" },
  { code: "cal_booking", label: "Calendar booking in the chat", note: "" },
  { code: "analytics_export", label: "Download chats and reports", note: "" },
  { code: "priority_support", label: "Priority support", note: "Shown on the plan card only" },
];
const FEATURE_LABEL = Object.fromEntries(FEATURES.map((f) => [f.code, f.label]));

const EMPTY_PLAN: Omit<Plan, "id"> = {
  slug: "",
  name: "",
  description: "",
  price_inr: 999,
  billing_cycle: "monthly",
  trial_days: 0,
  is_active: true,
  is_default_trial: false,
  max_kb_files: 20,
  max_monthly_messages: 2000,
  max_products: 200,
  ai_helper_daily_limit: 20,
  allow_widget_embed: true,
  features: ["embed_widget", "kb_upload", "agent_config"],
};

function errorMessage(err: unknown, fallback: string) {
  if (!(err instanceof ApiError)) return "Network error. Check your connection.";
  if (err.status === 401) return "Please sign in again as a super admin.";
  if (err.status === 403) return "Only super admins can change packages.";
  return typeof err.detail === "string" ? err.detail : fallback;
}

function limitText(val: number): string {
  return val === -1 ? "Unlimited" : val.toLocaleString("en-IN");
}

// -1 means unlimited, so it is the biggest value.
function lowered(before: number, after: number): boolean {
  const b = before === -1 ? Infinity : before;
  const a = after === -1 ? Infinity : after;
  return a < b;
}

// Changes that affect customers already on the plan, in plain words.
function customerImpact(before: Plan, after: Omit<Plan, "id">): string[] {
  const out: string[] = [];
  if (after.price_inr !== before.price_inr) {
    out.push(`Price changes from ₹${before.price_inr.toLocaleString("en-IN")} to ₹${after.price_inr.toLocaleString("en-IN")}. They pay the new price from their next payment.`);
  }
  const limits: [string, number, number][] = [
    ["Chat messages a month", before.max_monthly_messages, after.max_monthly_messages],
    ["Knowledge files", before.max_kb_files, after.max_kb_files],
    ["Shop products in chat", before.max_products, after.max_products],
    ["AI helper uses a day", before.ai_helper_daily_limit, after.ai_helper_daily_limit],
  ];
  for (const [name, b, a] of limits) {
    if (lowered(b, a)) out.push(`${name} goes down from ${limitText(b)} to ${limitText(a)} straight away.`);
  }
  const removed = before.features.filter((f) => !after.features.includes(f));
  for (const f of removed) out.push(`They lose “${FEATURE_LABEL[f] ?? f}” straight away.`);
  if (before.is_active && !after.is_active) out.push("New customers can no longer choose it (current customers keep it).");
  return out;
}

const card: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 14,
  background: "var(--bg-card)",
};
const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.72rem",
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: "var(--text-muted)",
  marginBottom: "0.35rem",
};
const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.55rem 0.75rem",
  fontSize: "0.875rem",
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "var(--bg)",
  color: "var(--text-primary)",
  boxSizing: "border-box",
};

function Badge({ children, tone }: { children: React.ReactNode; tone: "green" | "grey" | "amber" }) {
  const colors = {
    green: { c: "#059669", bg: "rgba(16,185,129,.12)" },
    grey: { c: "var(--text-muted)", bg: "var(--bg-surface)" },
    amber: { c: "#b45309", bg: "rgba(245,158,11,.14)" },
  }[tone];
  return (
    <span style={{ fontSize: "0.7rem", fontWeight: 650, padding: "2px 9px", borderRadius: 999, color: colors.c, background: colors.bg, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function NumberField({ label, value, onChange, hint }: { label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} style={inputStyle} />
      {hint && <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

export default function PlansAdminPage() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<(Omit<Plan, "id"> & { id?: number }) | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [impact, setImpact] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get<Plan[]>("/api/admin/plans");
      setPlans([...res].sort((a, b) => a.price_inr - b.price_inr || a.id - b.id));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Couldn't load the packages."));
    }
  }, []);

  useEffect(() => {
    // Initial load of the packages from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function requestSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim() || (!editing.id && !editing.slug.trim())) {
      setFormError("Give the package a name and a short id.");
      return;
    }
    const before = editing.id ? plans?.find((x) => x.id === editing.id) : undefined;
    const changes = before && (before.customer_count ?? 0) > 0 ? customerImpact(before, editing) : [];
    if (changes.length) {
      setImpact(changes);  // ask first: this changes things for paying customers
      return;
    }
    void save();
  }

  async function save() {
    if (!editing) return;
    setImpact(null);
    setSaving(true);
    setFormError("");
    const body = {
      name: editing.name.trim(),
      description: editing.description || "",
      price_inr: Math.max(0, Number(editing.price_inr) || 0),
      billing_cycle: editing.billing_cycle,
      trial_days: Math.max(0, Number(editing.trial_days) || 0),
      is_active: editing.is_active,
      is_default_trial: editing.is_default_trial,
      max_kb_files: Number(editing.max_kb_files),
      max_monthly_messages: Number(editing.max_monthly_messages),
      max_products: Number(editing.max_products),
      ai_helper_daily_limit: Number(editing.ai_helper_daily_limit),
      allow_widget_embed: editing.features.includes("embed_widget"),
      features: editing.features,
    };
    try {
      if (editing.id) {
        await api.put(`/api/admin/plans/${editing.id}`, body);
        setNotice(`Saved “${body.name}”.`);
      } else {
        await api.post("/api/admin/plans", { ...body, slug: editing.slug.trim().toLowerCase() });
        setNotice(`Created “${body.name}”.`);
      }
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(errorMessage(err, "Couldn't save the package."));
    } finally {
      setSaving(false);
    }
  }

  function toggleFeature(code: string, on: boolean) {
    if (!editing) return;
    const set = new Set(editing.features);
    if (on) set.add(code);
    else set.delete(code);
    setEditing({ ...editing, features: Array.from(set) });
  }

  return (
    <div style={{ width: "100%", padding: "1.5rem 2rem", boxSizing: "border-box", maxWidth: 1400, margin: "0 auto", display: "flex", flexDirection: "column", gap: "1rem", color: "var(--text-primary)", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "0.3rem" }}>Platform</div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>Packages</h1>
          <p style={{ margin: "0.3rem 0 0", fontSize: "0.9rem", color: "var(--text-secondary)", maxWidth: 820, lineHeight: 1.5 }}>
            Prices, limits and features of each plan. Customers see the packages marked “On Plans page”. New sign-ups get the
            package marked “Free trial” for its trial days.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError("");
            setEditing({ ...EMPTY_PLAN, features: [...EMPTY_PLAN.features] });
          }}
          style={{ padding: "0.6rem 1.1rem", borderRadius: 10, border: "none", background: "var(--ink)", color: "#fff", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer" }}
        >
          New package
        </button>
      </div>

      {notice && <div style={{ ...card, padding: "0.7rem 1rem", fontSize: "0.85rem", color: "#059669" }}>{notice}</div>}
      {error && <div style={{ ...card, padding: "0.7rem 1rem", fontSize: "0.85rem", color: "#dc2626" }}>{error}</div>}

      {!plans && !error && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
          {[0, 1, 2].map((i) => <SkeletonBlock key={i} height={320} radius={14} />)}
        </div>
      )}

      {plans && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
          {plans.map((p) => (
            <div key={p.id} style={{ ...card, padding: "1.1rem 1.2rem", display: "flex", flexDirection: "column", gap: "0.8rem", opacity: p.is_active ? 1 : 0.75 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: "1.05rem", fontWeight: 650 }}>{p.name}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    {p.slug} · {p.customer_count ?? 0} {(p.customer_count ?? 0) === 1 ? "customer" : "customers"}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                  {p.is_active ? <Badge tone="green">On Plans page</Badge> : <Badge tone="grey">Hidden</Badge>}
                  {p.is_default_trial && <Badge tone="amber">Free trial · {p.trial_days} days</Badge>}
                </div>
              </div>
              <div style={{ fontSize: "1.6rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
                {p.price_inr === 0 ? "Free" : `₹${p.price_inr.toLocaleString("en-IN")}`}
                {p.price_inr > 0 && <span style={{ fontSize: "0.85rem", fontWeight: 500, color: "var(--text-muted)" }}> / {p.billing_cycle === "yearly" ? "year" : "month"}</span>}
              </div>
              <div style={{ display: "grid", gap: 6, fontSize: "0.84rem", borderTop: "1px solid var(--border)", paddingTop: "0.8rem" }}>
                {[
                  ["Chat messages a month", limitText(p.max_monthly_messages)],
                  ["Knowledge files", limitText(p.max_kb_files)],
                  ["Shop products in chat", limitText(p.max_products)],
                  ["AI helper uses a day", limitText(p.ai_helper_daily_limit)],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                    <span>{k}</span>
                    <span style={{ fontWeight: 650, color: "var(--text-primary)" }}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {p.features.map((f) => (
                  <span key={f} style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: 6, border: "1px solid var(--border)", color: "var(--text-secondary)" }}>
                    {FEATURE_LABEL[f] ?? f}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setEditing({ ...p, description: p.description ?? "", features: [...p.features] });
                }}
                style={{ marginTop: "auto", padding: "0.55rem", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)", fontWeight: 600, fontSize: "0.84rem", cursor: "pointer" }}
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !saving && setEditing(null)}
          style={{ position: "fixed", inset: 0, background: "var(--scrim)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 60 }}
        >
          <form
            onSubmit={requestSave}
            onClick={(e) => e.stopPropagation()}
            style={{ ...card, width: "100%", maxWidth: 640, maxHeight: "90vh", overflowY: "auto", padding: "1.4rem", display: "grid", gap: "0.9rem", boxShadow: "0 24px 60px rgba(0,0,0,.25)" }}
          >
            <div style={{ fontSize: "1.15rem", fontWeight: 700 }}>{editing.id ? `Edit ${editing.name}` : "New package"}</div>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "0.75rem" }}>
              <div>
                <label style={labelStyle}>Name</label>
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Short id</label>
                <input
                  value={editing.slug}
                  disabled={Boolean(editing.id)}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="e.g. pro"
                  style={{ ...inputStyle, opacity: editing.id ? 0.6 : 1 }}
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Description</label>
              <textarea value={editing.description ?? ""} rows={2} onChange={(e) => setEditing({ ...editing, description: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <NumberField label="Price (₹)" value={editing.price_inr} onChange={(n) => setEditing({ ...editing, price_inr: n })} />
              <div>
                <label style={labelStyle}>Billing</label>
                <select value={editing.billing_cycle} onChange={(e) => setEditing({ ...editing, billing_cycle: e.target.value })} style={inputStyle}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="trial">Trial only</option>
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <NumberField label="Chat messages a month" value={editing.max_monthly_messages} hint="-1 = unlimited" onChange={(n) => setEditing({ ...editing, max_monthly_messages: n })} />
              <NumberField label="Knowledge files" value={editing.max_kb_files} hint="-1 = unlimited" onChange={(n) => setEditing({ ...editing, max_kb_files: n })} />
              <NumberField label="Shop products in chat" value={editing.max_products} hint="-1 = all (up to 2,000)" onChange={(n) => setEditing({ ...editing, max_products: n })} />
              <NumberField label="AI helper uses a day" value={editing.ai_helper_daily_limit} hint="Suggest, AI improve, rule writer… -1 = unlimited" onChange={(n) => setEditing({ ...editing, ai_helper_daily_limit: n })} />
            </div>

            <div style={{ ...card, padding: "0.8rem 0.9rem", display: "grid", gap: "0.6rem", background: "var(--bg-surface)" }}>
              <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: "0.86rem", cursor: "pointer" }}>
                <input type="checkbox" checked={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
                <span>
                  <strong>Show on the Plans page</strong>
                  <span style={{ display: "block", fontSize: "0.76rem", color: "var(--text-muted)" }}>Hidden packages stay valid for customers already on them.</span>
                </span>
              </label>
              <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: "0.86rem", cursor: "pointer" }}>
                <input type="checkbox" checked={editing.is_default_trial} onChange={(e) => setEditing({ ...editing, is_default_trial: e.target.checked })} />
                <span>
                  <strong>Free trial for new sign-ups</strong>
                  <span style={{ display: "block", fontSize: "0.76rem", color: "var(--text-muted)" }}>New accounts start on this package for free. Only one package can be the trial.</span>
                </span>
              </label>
              {editing.is_default_trial && (
                <div style={{ maxWidth: 220 }}>
                  <NumberField label="Free days" value={editing.trial_days} onChange={(n) => setEditing({ ...editing, trial_days: n })} />
                </div>
              )}
            </div>

            <div>
              <label style={labelStyle}>Features</label>
              <div style={{ display: "grid", gap: 6 }}>
                {FEATURES.map((f) => (
                  <label key={f.code} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: "0.86rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={editing.features.includes(f.code)} onChange={(e) => toggleFeature(f.code, e.target.checked)} />
                    <span>
                      {f.label}
                      {f.note && <span style={{ display: "block", fontSize: "0.74rem", color: "var(--text-muted)" }}>{f.note}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {formError && <div style={{ fontSize: "0.84rem", color: "#dc2626" }}>{formError}</div>}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
              <button type="button" disabled={saving} onClick={() => setEditing(null)} style={{ padding: "0.55rem 1rem", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)", fontWeight: 600, cursor: "pointer" }}>
                Cancel
              </button>
              <button type="submit" disabled={saving} style={{ padding: "0.55rem 1.2rem", borderRadius: 9, border: "none", background: "var(--ink)", color: "#fff", fontWeight: 600, cursor: saving ? "wait" : "pointer", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(impact && editing)}
        tone="warning"
        eyebrow="Affects current customers"
        title={(() => {
          const n = plans?.find((x) => x.id === editing?.id)?.customer_count ?? 0;
          return `Change ${editing?.name ?? "this package"} for ${n} ${n === 1 ? "customer" : "customers"}?`;
        })()}
        description="These changes apply to everyone already on this package:"
        confirmLabel="Save changes"
        busy={saving}
        onCancel={() => setImpact(null)}
        onConfirm={() => void save()}
      >
        <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem", display: "grid", gap: 6, fontSize: "0.86rem", color: "var(--text-secondary)" }}>
          {(impact ?? []).map((line) => <li key={line}>{line}</li>)}
        </ul>
      </ConfirmDialog>
    </div>
  );
}
