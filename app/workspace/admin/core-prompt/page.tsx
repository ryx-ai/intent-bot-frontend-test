"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { classifyAdminError } from "@/lib/admin-auth";
import { ConfirmDialog } from "../../_components/ConfirmDialog";
import { Button, Dialog, Input, Notice, Page, PageHeader, Select } from "../../_components/ui";
import { TwoStepSetupRequired } from "../_components/TwoStepSetupRequired";
import type { UserInfo } from "@/lib/types";

interface GlobalPromptResponse {
  template: string;
  is_customized: boolean;
  version: number;
  updated_at: string | null;
  updated_by_email: string | null;
  default_template: string;
}

interface PreviewResponse {
  valid: boolean;
  preview: string | null;
  errors: string[];
}

const REQUIRED_TOKENS = [
  { tag: "[ACTION:SHOW_CALENDAR]", label: "Show calendar", desc: "Lets the assistant open the booking calendar" },
  { tag: "[ACTION:SAVE_LEAD", label: "Save lead", desc: "Lets the assistant save a visitor's details" },
  { tag: "{{DYNAMIC_ROLE}}", label: "Assistant type", desc: "Sales, Support, Shop… as chosen by the customer" },
  { tag: "{{DYNAMIC_CALENDAR_LINK}}", label: "Booking link", desc: "The customer's own booking link" },
  { tag: "{{DYNAMIC_ROLE_BEHAVIOR}}", label: "Type behaviour", desc: "How that assistant type should act" },
  { tag: "{{DYNAMIC_ANALYTICS}}", label: "Tracking", desc: "What to note about each chat (lead score, budget…)" },
];

const OPTIONAL_INJECTION_TOKENS = [
  { tag: "{{COMPANY_NAME}}", label: "Business name", desc: "e.g. Snow Gear Shop" },
  { tag: "{{COMPANY_POSSESSIVE}}", label: "Business name's", desc: "e.g. Snow Gear Shop's" },
  { tag: "{{KNOWLEDGE_BASE_CONTEXT}}", label: "Knowledge", desc: "The customer's files and website pages" },
  { tag: "{{TENANT_CUSTOM_RULES}}", label: "Customer rules", desc: "Rules the customer added themselves" },
  { tag: "{{DYNAMIC_IMAGE_KEYS}}", label: "Pictures", desc: "Names of the customer's pictures" },
];

export default function CorePromptAdminPage() {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const [config, setConfig] = useState<GlobalPromptResponse | null>(null);
  const [templateText, setTemplateText] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [twoStepSetupRequired, setTwoStepSetupRequired] = useState(false);

  // Preview Modal
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewOutput, setPreviewOutput] = useState<string | null>(null);
  const [sampleCompany, setSampleCompany] = useState("Tigrid Technologies");
  const [sampleRole, setSampleRole] = useState("hybrid");

  // Reset Confirm Dialog
  const [showResetDialog, setShowResetDialog] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const user = await api.get<UserInfo>("/api/auth/me");
      if (user.role !== "super_admin") {
        router.replace("/workspace/testing");
        return;
      }

      const data = await api.get<GlobalPromptResponse>("/api/admin/core-prompt");
      setConfig(data);
      setTemplateText(data.template || data.default_template || "");
      setFeedback(null);
      setTwoStepSetupRequired(false);
    } catch (err) {
      const classified = classifyAdminError(err, {
        fallback: "Failed to load Core System Prompt configuration.",
      });
      if (classified.kind === "two_step_setup_required") {
        setTwoStepSetupRequired(true);
        setFeedback(null);
        return;
      }
      setTwoStepSetupRequired(false);
      setFeedback({ type: "error", message: classified.message });
    } finally {
      setLoading(false);
    }
  }, [router]);

  // Load config & verify super admin
  useEffect(() => {
    // Initial load of the core prompt configuration from the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData]);

  // Insert token helper
  const handleInsertToken = (token: string) => {
    const el = textareaRef.current;
    if (!el) {
      setTemplateText((prev) => prev + "\n" + token);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = templateText.substring(0, start) + token + templateText.substring(end);
    setTemplateText(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 50);
  };

  // Client-side quick check
  const missingRequired = REQUIRED_TOKENS.filter((t) => !templateText.includes(t.tag));

  // Save changes
  const handleSave = async () => {
    setFeedback(null);
    setValidationErrors([]);

    if (missingRequired.length > 0) {
      setValidationErrors(
        missingRequired.map((t) => `Missing required protocol: ${t.tag} (${t.desc})`)
      );
      setFeedback({
        type: "error",
        message: "Validation failed: Required system protocols must be preserved.",
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await api.post<GlobalPromptResponse>("/api/admin/core-prompt", {
        core_prompt_template: templateText,
      });
      setConfig(updated);
      setTemplateText(updated.template);
      setFeedback({
        type: "success",
        message: `Global Core System Prompt updated successfully (v${updated.version}). Changes propagate to all platform-managed tenant agents.`,
      });
    } catch (err) {
      const classified = classifyAdminError(err, {
        fallback: "Failed to save Core System Prompt template.",
      });
      if (classified.kind === "two_step_setup_required") {
        setTwoStepSetupRequired(true);
        return;
      }
      setFeedback({ type: "error", message: classified.message });
    } finally {
      setSaving(false);
    }
  };

  // Reset to Platform Default
  const handleConfirmReset = async () => {
    setResetting(true);
    setFeedback(null);
    setValidationErrors([]);
    try {
      const reset = await api.post<GlobalPromptResponse>("/api/admin/core-prompt/reset", {});
      setConfig(reset);
      setTemplateText(reset.template);
      setShowResetDialog(false);
      setFeedback({
        type: "success",
        message: "Successfully reset Core System Prompt to platform default. Tenant agents inherit standard platform guardrails.",
      });
    } catch (err) {
      const classified = classifyAdminError(err, {
        fallback: "Failed to reset Core System Prompt.",
      });
      if (classified.kind === "two_step_setup_required") {
        setShowResetDialog(false);
        setTwoStepSetupRequired(true);
        return;
      }
      setFeedback({ type: "error", message: classified.message });
    } finally {
      setResetting(false);
    }
  };

  // Preview compilation
  const handlePreview = async () => {
    setPreviewing(true);
    setFeedback(null);
    setValidationErrors([]);
    try {
      const res = await api.post<PreviewResponse>("/api/admin/core-prompt/preview", {
        core_prompt_template: templateText,
        sample_company_name: sampleCompany,
        sample_role: sampleRole,
      });

      if (!res.valid) {
        setValidationErrors(res.errors || ["Preview compilation failed."]);
        setFeedback({
          type: "error",
          message: "Template contains validation errors. Resolve them before compiling.",
        });
        return;
      }

      setPreviewOutput(res.preview);
      setShowPreviewModal(true);
    } catch (err) {
      const classified = classifyAdminError(err, {
        fallback: "Failed to generate prompt preview.",
      });
      if (classified.kind === "two_step_setup_required") {
        setShowPreviewModal(false);
        setTwoStepSetupRequired(true);
        return;
      }
      setFeedback({ type: "error", message: classified.message });
    } finally {
      setPreviewing(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          width: "100%",
          padding: "3rem",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh",
          color: "var(--text-secondary)",
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
          <div
            style={{
              width: 32,
              height: 32,
              border: "3px solid color-mix(in srgb, var(--text-primary) 11%, transparent)",
              borderTopColor: "var(--text-primary)",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
            }}
          />
          <span>Loading platform Core System Prompt configuration...</span>
        </div>
      </div>
    );
  }

  if (twoStepSetupRequired) {
    return (
      <Page>
        <PageHeader
          eyebrow="Platform"
          title="Core prompt"
          description="The master instructions every customer's assistant follows. Saving here changes every assistant on the platform."
        />
        <TwoStepSetupRequired onRefresh={loadData} />
      </Page>
    );
  }

  if (!config && feedback?.type === "error") {
    return (
      <Page>
        <PageHeader
          eyebrow="Platform"
          title="Core prompt"
          description="The master instructions every customer's assistant follows. Saving here changes every assistant on the platform."
        />
        <Notice tone="error">{feedback.message}</Notice>
      </Page>
    );
  }

  const isCustomized = config?.is_customized ?? false;
  const isDirty = config && templateText !== config.template;

  return (
    <Page>
      <PageHeader
        eyebrow="Platform"
        title="Core prompt"
        description={
          <>The master instructions every customer&apos;s assistant follows. Saving here changes every assistant on the platform.</>
        }
        meta={
          <>
            <span className="ui-pill">
              <span aria-hidden className="ui-dot" style={{ background: isCustomized ? "#f59e0b" : "#10b981" }} />
              {isCustomized ? "Customised" : "Platform default"}
            </span>
            <span className="ui-pill">v{config?.version ?? 1}</span>
            <span>
              {config?.updated_at
                ? `Last changed ${new Date(config.updated_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}${config?.updated_by_email ? ` by ${config.updated_by_email}` : ""}`
                : "Never changed"}
            </span>
          </>
        }
        actions={
          <>
            {isCustomized && (
              <Button variant="secondary" className="ui-btn--danger-text" onClick={() => setShowResetDialog(true)} disabled={resetting || saving}>
                Reset to default
              </Button>
            )}
            <Button variant="secondary" onClick={handlePreview} disabled={previewing || saving}>
              {previewing ? "Building preview..." : "Preview"}
            </Button>
            <Button onClick={handleSave} disabled={saving || resetting}>
              {saving ? "Saving..." : isDirty ? "Save changes •" : "Save changes"}
            </Button>
          </>
        }
      />

      {feedback && (
        <Notice tone={feedback.type === "success" ? "success" : "error"}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <span>{feedback.message}</span>
            <button type="button" className="ui-close" aria-label="Dismiss" onClick={() => setFeedback(null)}>
              &times;
            </button>
          </div>
        </Notice>
      )}

      {validationErrors.length > 0 && (
        <Notice tone="error">
          <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Protocol Validation Errors ({validationErrors.length})</div>
          <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
            {validationErrors.map((err, idx) => (
              <li key={idx} style={{ marginBottom: "0.25rem" }}>
                {err}
              </li>
            ))}
          </ul>
        </Notice>
      )}

      <style>{`
        .cp-grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 1rem; height: calc(100vh - 205px); min-height: 420px; }
        .cp-grid > * { min-height: 0; height: 100%; }
        .cp-token { width: 100%; text-align: left; font-family: inherit; cursor: pointer; transition: background .15s, border-color .15s; }
        .cp-token:hover { background: var(--bg-surface); border-color: var(--text-muted); }
        .cp-text { flex: 1; min-height: 0; }
        @media (max-width: 1000px) {
          .cp-grid { grid-template-columns: 1fr; height: auto; }
          .cp-grid > * { height: auto; }
          .cp-text { flex: none; height: 60vh; }
        }
      `}</style>

      <div className="cp-grid">
        {/* Editor */}
        <div
          style={{
            borderRadius: "16px",
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            boxShadow: "0 1px 2px rgba(15,23,42,.04), 0 6px 18px rgba(15,23,42,.04)",
          }}
        >
          <div
            style={{
              padding: "0.7rem 1.1rem",
              borderBottom: "1px solid var(--border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span style={{ fontSize: "0.88rem", fontWeight: 650, color: "var(--text-primary)" }}>Instructions</span>
            <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
              {templateText.length.toLocaleString()} characters · {templateText.split("\n").length} lines
            </span>
          </div>
          <textarea
            ref={textareaRef}
            className="cp-text"
            value={templateText}
            onChange={(e) => setTemplateText(e.target.value)}
            spellCheck={false}
            style={{
              width: "100%",
              padding: "1rem 1.1rem",
              boxSizing: "border-box",
              backgroundColor: "var(--bg-card)",
              border: "none",
              color: "var(--text-primary)",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              fontSize: "0.84rem",
              lineHeight: 1.65,
              resize: "none",
              outline: "none",
            }}
          />
        </div>

        {/* Side panel: placeholders + note */}
        <aside
          style={{
            borderRadius: "16px",
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
            boxShadow: "0 1px 2px rgba(15,23,42,.04)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <div style={{ padding: "0.8rem 1rem 0.6rem", borderBottom: "1px solid var(--border)" }}>
            <div style={{ fontSize: "0.88rem", fontWeight: 650 }}>Placeholders</div>
            <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: 2 }}>
              Click to insert where your cursor is. Each is filled in per customer.
            </div>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "0.7rem 0.75rem", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--text-muted)", padding: "0.2rem 0.25rem" }}>
              Must stay in
            </div>
            {REQUIRED_TOKENS.map((t) => {
              const present = templateText.includes(t.tag);
              return (
                <button
                  key={t.tag}
                  type="button"
                  className="cp-token"
                  onClick={() => handleInsertToken(t.tag)}
                  title={t.tag}
                  style={{ padding: "0.5rem 0.65rem", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)" }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>{t.label}</span>
                    <span
                      style={{
                        fontSize: "0.66rem",
                        fontWeight: 650,
                        padding: "1px 7px",
                        borderRadius: 999,
                        color: present ? "color-mix(in srgb, #10b981 70%, var(--text-primary))" : "color-mix(in srgb, #ef4444 75%, var(--text-primary))",
                        background: present ? "color-mix(in srgb, #10b981 12%, transparent)" : "color-mix(in srgb, #ef4444 12%, transparent)",
                      }}
                    >
                      {present ? "In use" : "Missing"}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 2 }}>{t.desc}</div>
                </button>
              );
            })}
            <div style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--text-muted)", padding: "0.6rem 0.25rem 0.2rem" }}>
              Optional
            </div>
            {OPTIONAL_INJECTION_TOKENS.map((t) => (
              <button
                key={t.tag}
                type="button"
                className="cp-token"
                onClick={() => handleInsertToken(t.tag)}
                title={t.tag}
                style={{ padding: "0.5rem 0.65rem", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text-primary)" }}
              >
                <div style={{ fontSize: "0.82rem", fontWeight: 600 }}>{t.label}</div>
                <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 2 }}>{t.desc}</div>
              </button>
            ))}
          </div>
          <div style={{ padding: "0.75rem 1rem", borderTop: "1px solid var(--border)", background: "var(--bg-surface)", fontSize: "0.76rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            <strong style={{ color: "var(--text-primary)" }}>Applies to everyone.</strong> Each assistant picks up changes the
            next time it is rebuilt. Rules set for one customer are kept.
          </div>
        </aside>
      </div>

      {/* Preview Modal */}
      <Dialog open={showPreviewModal} onClose={() => setShowPreviewModal(false)} maxWidth={960}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700 }}>Preview</h3>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
              What an assistant receives, filled in for a sample business.
            </p>
          </div>
          <button type="button" className="ui-close" aria-label="Close" onClick={() => setShowPreviewModal(false)}>
            &times;
          </button>
        </div>

        <div className="ui-card ui-card--muted" style={{ margin: "1rem 0", padding: "0.75rem 1rem", display: "flex", gap: "1.25rem", alignItems: "center", flexWrap: "wrap", fontSize: "0.85rem" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-secondary)" }}>
            Business
            <Input type="text" value={sampleCompany} onChange={(e) => setSampleCompany(e.target.value)} style={{ width: 200 }} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-secondary)" }}>
            Assistant type
            <Select value={sampleRole} onChange={(e) => setSampleRole(e.target.value)} style={{ width: "auto" }}>
              <option value="hybrid">Sales + Support (Hybrid)</option>
              <option value="sales">Sales</option>
              <option value="support">Support</option>
              <option value="booking">Demo Booking</option>
            </Select>
          </label>
          <Button size="sm" onClick={handlePreview}>
            Refresh
          </Button>
        </div>

        <pre className="ui-mono-box" style={{ margin: 0, padding: "1.25rem", fontSize: "0.825rem", lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {previewOutput}
        </pre>

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1rem" }}>
          <Button variant="secondary" onClick={() => setShowPreviewModal(false)}>
            Close
          </Button>
        </div>
      </Dialog>

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        open={showResetDialog}
        eyebrow="Reset Platform Template"
        title="Reset Core System Prompt to Platform Default?"
        description="This will clear all Super Admin global customizations and restore the platform's default Core System Prompt template. All platform-managed tenant agents will inherit baseline platform system instructions upon their next prompt rebuild."
        confirmLabel="Reset to Default"
        tone="warning"
        busy={resetting}
        onCancel={() => setShowResetDialog(false)}
        onConfirm={handleConfirmReset}
      />
    </Page>
  );
}
