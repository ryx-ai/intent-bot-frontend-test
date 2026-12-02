"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { classifyAdminError } from "@/lib/admin-auth";
import { SkeletonBlock } from "../../_components/Loader";
import { ConfirmDialog } from "../../_components/ConfirmDialog";
import { Button, Card, Checkbox, Dialog, Field, Input, Notice, Page, PageHeader, Select, Textarea } from "../../_components/ui";
import { TwoStepSetupRequired } from "../_components/TwoStepSetupRequired";
import type { Plan } from "@/lib/types";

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

function classifyPlansError(err: unknown, fallback: string) {
  return classifyAdminError(err, {
    fallback,
    forbiddenMessage: "Only super admins can change packages.",
    unauthorizedMessage: "Please sign in again as a super admin.",
  });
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


function NumberField({ label, value, onChange, hint }: { label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <Input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </Field>
  );
}

export default function PlansAdminPage() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState("");
  const [twoStepSetupRequired, setTwoStepSetupRequired] = useState(false);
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
      setTwoStepSetupRequired(false);
    } catch (err) {
      const classified = classifyPlansError(err, "Couldn't load the packages.");
      if (classified.kind === "two_step_setup_required") {
        setPlans(null);
        setError("");
        setTwoStepSetupRequired(true);
        return;
      }
      setTwoStepSetupRequired(false);
      setError(classified.message);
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
      const classified = classifyPlansError(err, "Couldn't save the package.");
      if (classified.kind === "two_step_setup_required") {
        setEditing(null);
        setPlans(null);
        setError("");
        setTwoStepSetupRequired(true);
        return;
      }
      setFormError(classified.message);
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

  const editingCount = plans?.find((x) => x.id === editing?.id)?.customer_count ?? 0;

  return (
    <Page>
      <PageHeader
        eyebrow="Platform"
        title="Packages"
        description={
          <>
            Prices, limits and features of each plan. Customers see the packages marked “On Plans page”. New sign-ups get the
            package marked “Free trial” for its trial days.
          </>
        }
        actions={
          !twoStepSetupRequired ? (
            <Button
              onClick={() => {
                setFormError("");
                setEditing({ ...EMPTY_PLAN, features: [...EMPTY_PLAN.features] });
              }}
            >
              New package
            </Button>
          ) : undefined
        }
      />

      {twoStepSetupRequired ? (
        <TwoStepSetupRequired onRefresh={load} />
      ) : (
        <>
          {notice && <Notice tone="success">{notice}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}

          {!plans && !error && (
            <div className="ui-grid-cards">
              {[0, 1, 2].map((i) => <SkeletonBlock key={i} height={420} radius={22} />)}
            </div>
          )}

          {plans && (
        <div className="pk-grid">
          {plans.map((p) => {
            const customers = p.customer_count ?? 0;
            const cls = `pk-card${p.is_default_trial ? " pk-card--featured" : ""}${p.is_active ? "" : " pk-card--hidden"}`;
            return (
              <article key={p.id} className={cls}>
                {p.is_default_trial && <div className="pk-ribbon">Free for {p.trial_days} days · every new sign-up</div>}
                <header className="pk-head">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="pk-name">{p.name}</h3>
                    <div className="pk-meta">
                      <code>{p.slug}</code>
                      <span>
                        {customers} {customers === 1 ? "customer" : "customers"}
                      </span>
                    </div>
                  </div>
                  <span className={`pk-status ${p.is_active ? "is-on" : "is-off"}`}>
                    <i aria-hidden />
                    {p.is_active ? "On Plans page" : "Hidden"}
                  </span>
                </header>

                {p.description && <p className="pk-desc">{p.description}</p>}

                <div className="pk-price">
                  <span className="pk-amount">{p.price_inr === 0 ? "Free" : `₹${p.price_inr.toLocaleString("en-IN")}`}</span>
                  {p.price_inr > 0 && <span className="pk-per">/ {p.billing_cycle === "yearly" ? "year" : "month"}</span>}
                </div>

                <dl className="pk-limits">
                  {[
                    ["Chat messages a month", limitText(p.max_monthly_messages)],
                    ["Knowledge files", limitText(p.max_kb_files)],
                    ["Shop products in chat", limitText(p.max_products)],
                    ["AI helper uses a day", limitText(p.ai_helper_daily_limit)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>

                <ul className="pk-features">
                  {p.features.map((f) => (
                    <li key={f}>
                      <span className="pk-check" aria-hidden>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                      {FEATURE_LABEL[f] ?? f}
                    </li>
                  ))}
                </ul>

                <div className="pk-foot">
                  <Button
                    variant={p.is_default_trial ? "primary" : "secondary"}
                    block
                    onClick={() => {
                      setFormError("");
                      setEditing({ ...p, description: p.description ?? "", features: [...p.features] });
                    }}
                  >
                    Edit package
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      <Dialog open={Boolean(editing)} onClose={() => !saving && setEditing(null)}>
        {editing && (
          <form onSubmit={requestSave} style={{ display: "grid", gap: "0.9rem" }}>
            <div style={{ fontSize: "1.15rem", fontWeight: 700 }}>{editing.id ? `Edit ${editing.name}` : "New package"}</div>

            <div className="ui-grid-2" style={{ gridTemplateColumns: "2fr 1fr" }}>
              <Field label="Name">
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Field>
              <Field label="Short id">
                <Input
                  value={editing.slug}
                  disabled={Boolean(editing.id)}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="e.g. pro"
                />
              </Field>
            </div>
            <Field label="Description">
              <Textarea value={editing.description ?? ""} rows={2} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Field>

            <div className="ui-grid-2">
              <NumberField label="Price (₹)" value={editing.price_inr} onChange={(n) => setEditing({ ...editing, price_inr: n })} />
              <Field label="Billing">
                <Select value={editing.billing_cycle} onChange={(e) => setEditing({ ...editing, billing_cycle: e.target.value })}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="trial">Trial only</option>
                </Select>
              </Field>
            </div>

            <div className="ui-grid-2">
              <NumberField label="Chat messages a month" value={editing.max_monthly_messages} hint="-1 = unlimited" onChange={(n) => setEditing({ ...editing, max_monthly_messages: n })} />
              <NumberField label="Knowledge files" value={editing.max_kb_files} hint="-1 = unlimited" onChange={(n) => setEditing({ ...editing, max_kb_files: n })} />
              <NumberField label="Shop products in chat" value={editing.max_products} hint="-1 = all (up to 2,000)" onChange={(n) => setEditing({ ...editing, max_products: n })} />
              <NumberField label="AI helper uses a day" value={editing.ai_helper_daily_limit} hint="Suggest, AI improve, rule writer… -1 = unlimited" onChange={(n) => setEditing({ ...editing, ai_helper_daily_limit: n })} />
            </div>

            <Card muted style={{ padding: "0.8rem 0.9rem", display: "grid", gap: "0.6rem" }}>
              <Checkbox
                checked={editing.is_active}
                onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                label={<strong>Show on the Plans page</strong>}
                note="Hidden packages stay valid for customers already on them."
              />
              <Checkbox
                checked={editing.is_default_trial}
                onChange={(e) => setEditing({ ...editing, is_default_trial: e.target.checked })}
                label={<strong>Free trial for new sign-ups</strong>}
                note="New accounts start on this package for free. Only one package can be the trial."
              />
              {editing.is_default_trial && (
                <div style={{ maxWidth: 220 }}>
                  <NumberField label="Free days" value={editing.trial_days} onChange={(n) => setEditing({ ...editing, trial_days: n })} />
                </div>
              )}
            </Card>

            <div>
              <span className="ui-label">Features</span>
              <div style={{ display: "grid", gap: 6 }}>
                {FEATURES.map((f) => (
                  <Checkbox
                    key={f.code}
                    checked={editing.features.includes(f.code)}
                    onChange={(e) => toggleFeature(f.code, e.target.checked)}
                    label={f.label}
                    note={f.note || undefined}
                  />
                ))}
              </div>
            </div>

            {formError && <div style={{ fontSize: "0.84rem", color: "#dc2626" }}>{formError}</div>}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
              <Button variant="secondary" disabled={saving} onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(impact && editing)}
        tone="warning"
        eyebrow="Affects current customers"
        title={`Change ${editing?.name ?? "this package"} for ${editingCount} ${editingCount === 1 ? "customer" : "customers"}?`}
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
    </Page>
  );
}
