"use client";

import { Spinner } from "../_components/Loader";
import { C, EXAMPLE_CHIPS } from "./shared";
import type { AssistantRules } from "./useAssistantRules";

/** “Tell us what to change”: the assistant's custom rules. */
export default function RulesCard({ r }: { r: AssistantRules }) {
  const { rules, rulesLoading, hasUnappliedChanges, maxRules, ruleInstructionInput, setRuleInstructionInput, addingRule, editingRuleId, setEditingRuleId, editingRuleText, setEditingRuleText, savingEditRule, deletingRuleId, togglingRuleId, applyingChanges, ruleError, setRuleError, applyError, handleAddRule, handleToggleRule, handleStartEdit, handleSaveEdit, handleDeleteRule, handleApplyChanges } = r;
  return (
      <section
        style={{
          backgroundColor: C.bgCard,
          border: `1px solid ${C.border}`,
          borderRadius: 14,
          padding: "1.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
        }}
      >
        <div>
          <div
            style={{
              marginBottom: "0.35rem",
            }}
          >
            <h2
              style={{
                fontSize: "1rem",
                fontWeight: 700,
                color: C.textPrimary,
                margin: 0,
              }}
            >
              Tell us what to change
            </h2>
          </div>
          <p
            style={{
              fontSize: "0.8rem",
              color: C.textSecondary,
              margin: 0,
              lineHeight: 1.45,
            }}
          >
            Give your assistant clear, simple rules. We&apos;ll turn your request into a live rule.
          </p>
        </div>

        {/* Input & Add Button */}
        <div>
          <div
            style={{
              display: "flex",
              gap: "0.65rem",
              alignItems: "center",
            }}
          >
            <input
              type="text"
              value={ruleInstructionInput}
              onChange={(e) => {
                setRuleInstructionInput(e.target.value);
                if (ruleError) setRuleError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleAddRule();
                }
              }}
              placeholder="e.g. Don't talk about pricing"
              disabled={addingRule || rules.length >= maxRules}
              style={{
                flex: 1,
                backgroundColor: C.bgSurface,
                border: `1px solid ${ruleError ? C.error : C.border}`,
                borderRadius: 8,
                padding: "0.65rem 0.85rem",
                fontSize: "0.85rem",
                color: C.textPrimary,
                outline: "none",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
            <button
              type="button"
              onClick={() => handleAddRule()}
              disabled={addingRule || !ruleInstructionInput.trim() || rules.length >= maxRules}
              style={{
                backgroundColor:
                  addingRule || !ruleInstructionInput.trim() || rules.length >= maxRules
                    ? C.bgHover
                    : C.accent,
                color:
                  addingRule || !ruleInstructionInput.trim() || rules.length >= maxRules
                    ? C.textMuted
                    : "#ffffff",
                border: "none",
                borderRadius: 8,
                padding: "0.65rem 1.35rem",
                fontSize: "0.85rem",
                fontWeight: 600,
                cursor:
                  addingRule || !ruleInstructionInput.trim() || rules.length >= maxRules
                    ? "default"
                    : "pointer",
                transition: "all 0.15s ease",
                fontFamily: "inherit",
                whiteSpace: "nowrap",
                boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
              }}
            >
              {addingRule ? "Synthesizing…" : "Add"}
            </button>
          </div>

          {/* Example Chips */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              flexWrap: "wrap",
              marginTop: "0.65rem",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                color: C.textMuted,
                fontWeight: 500,
              }}
            >
              Examples:
            </span>
            {EXAMPLE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setRuleInstructionInput(chip);
                  if (ruleError) setRuleError("");
                }}
                disabled={addingRule || rules.length >= maxRules}
                style={{
                  backgroundColor: "transparent",
                  border: `1px solid ${C.border}`,
                  borderRadius: 999,
                  padding: "0.22rem 0.65rem",
                  fontSize: "0.75rem",
                  color: C.textSecondary,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = C.accent;
                  e.currentTarget.style.color = C.accent;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = C.border;
                  e.currentTarget.style.color = C.textSecondary;
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Rule Error Notice */}
          {ruleError && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: "0.75rem",
                padding: "0.55rem 0.85rem",
                borderRadius: 8,
                backgroundColor: "rgba(239, 68, 68, 0.12)",
                border: `1px solid ${C.error}`,
                color: C.error,
                fontSize: "0.78rem",
              }}
            >
              <span>{ruleError}</span>
              <button
                type="button"
                onClick={() => setRuleError("")}
                style={{
                  background: "none",
                  border: "none",
                  color: C.error,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  padding: "0 4px",
                }}
              >
                ✕
              </button>
            </div>
          )}

          {/* Max Rules Quota Warning */}
          {rules.length >= maxRules && (
            <div
              style={{
                marginTop: "0.65rem",
                padding: "0.5rem 0.75rem",
                borderRadius: 6,
                backgroundColor: "rgba(245, 158, 11, 0.1)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                color: "#b45309",
                fontSize: "0.75rem",
              }}
            >
              Rule quota reached ({maxRules}/{maxRules}). Delete or deactivate an existing rule to add more.
            </div>
          )}
        </div>

        {/* Divider */}
        <div style={{ height: 1, backgroundColor: C.border }} />

        {/* Your Custom Rules Section */}
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "0.85rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <h3
                style={{
                  fontSize: "0.92rem",
                  fontWeight: 700,
                  color: C.textPrimary,
                  margin: 0,
                }}
              >
                Your custom rules
              </h3>
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: C.textMuted,
                  backgroundColor: C.bgSurface,
                  padding: "2px 8px",
                  borderRadius: 999,
                  border: `1px solid ${C.border}`,
                }}
              >
                {rules.length}/{maxRules}
              </span>
            </div>

            {hasUnappliedChanges && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  color: "#d97706",
                  backgroundColor: "rgba(245, 158, 11, 0.12)",
                  padding: "2px 8px",
                  borderRadius: 999,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    backgroundColor: "#f59e0b",
                  }}
                />
                Not applied yet
              </span>
            )}
          </div>

          {/* Rules List */}
          {rulesLoading ? (
            <div
              style={{
                color: C.textMuted,
                fontSize: "0.8rem",
                padding: "1rem 0",
                textAlign: "center",
              }}
            >
              <Spinner size={18} stroke={2.2} />
            </div>
          ) : rules.length === 0 ? (
            <div
              style={{
                padding: "1.5rem 1rem",
                textAlign: "center",
                backgroundColor: C.bgSurface,
                borderRadius: 8,
                border: `1px dashed ${C.border}`,
                color: C.textMuted,
                fontSize: "0.82rem",
              }}
            >
              No custom rules yet. Tell us what to change above to create your first rule.
            </div>
          ) : (
            <div style={{ display: "grid", gap: "0.6rem" }}>
              {rules.map((r) => {
                const isEditing = editingRuleId === r.id;
                return (
                  <div
                    key={r.id}
                    style={{
                      padding: "0.75rem 0.9rem",
                      backgroundColor: C.bgSurface,
                      borderRadius: 8,
                      border: `1px solid ${C.border}`,
                      transition: "border-color 0.15s ease",
                    }}
                  >
                    {isEditing ? (
                      /* Inline Edit Mode */
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.5rem",
                        }}
                      >
                        <textarea
                          value={editingRuleText}
                          onChange={(e) => setEditingRuleText(e.target.value)}
                          rows={2}
                          style={{
                            width: "100%",
                            backgroundColor: C.bgCard,
                            border: `1px solid ${C.accent}`,
                            borderRadius: 6,
                            padding: "0.5rem 0.75rem",
                            fontSize: "0.82rem",
                            color: C.textPrimary,
                            outline: "none",
                            fontFamily: "inherit",
                            resize: "vertical",
                            boxSizing: "border-box",
                          }}
                        />
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: "0.5rem",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRuleId(null);
                              setEditingRuleText("");
                            }}
                            disabled={savingEditRule}
                            style={{
                              background: "none",
                              border: `1px solid ${C.border}`,
                              borderRadius: 6,
                              padding: "0.3rem 0.75rem",
                              fontSize: "0.75rem",
                              color: C.textSecondary,
                              cursor: "pointer",
                              fontFamily: "inherit",
                            }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(r.id)}
                            disabled={savingEditRule || !editingRuleText.trim()}
                            style={{
                              backgroundColor: "var(--ink)",
                              border: "none",
                              borderRadius: 6,
                              padding: "0.3rem 0.85rem",
                              fontSize: "0.75rem",
                              color: "#ffffff",
                              fontWeight: 600,
                              cursor: "pointer",
                              fontFamily: "inherit",
                            }}
                          >
                            {savingEditRule ? "Saving…" : "Save"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* View Mode */
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: "0.85rem",
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.45rem",
                              flexWrap: "wrap",
                              marginBottom: 4,
                            }}
                          >
                            {!r.is_applied && (
                              <span
                                style={{
                                  fontSize: "0.68rem",
                                  fontWeight: 700,
                                  color: "#d97706",
                                  backgroundColor: "rgba(245, 158, 11, 0.14)",
                                  padding: "1px 6px",
                                  borderRadius: 4,
                                }}
                              >
                                Not applied yet
                              </span>
                            )}
                            {r.category && r.category !== "general" && (
                              <span
                                style={{
                                  fontSize: "0.68rem",
                                  color: C.textMuted,
                                  backgroundColor: C.bgCard,
                                  border: `1px solid ${C.border}`,
                                  padding: "1px 5px",
                                  borderRadius: 4,
                                  textTransform: "capitalize",
                                }}
                              >
                                {r.category}
                              </span>
                            )}
                          </div>
                          <p
                            style={{
                              fontSize: "0.83rem",
                              color: r.is_active ? C.textPrimary : C.textMuted,
                              textDecoration: r.is_active ? "none" : "line-through",
                              margin: 0,
                              lineHeight: 1.45,
                              wordBreak: "break-word",
                            }}
                          >
                            {r.instruction_text}
                          </p>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.45rem",
                            flexShrink: 0,
                          }}
                        >
                          {/* Toggle Active / Inactive */}
                          <button
                            type="button"
                            onClick={() => handleToggleRule(r)}
                            disabled={togglingRuleId === r.id}
                            title={r.is_active ? "Click to deactivate rule" : "Click to activate rule"}
                            style={{
                              backgroundColor: r.is_active
                                ? "rgba(16, 185, 129, 0.12)"
                                : "rgba(156, 163, 175, 0.14)",
                              border: `1px solid ${r.is_active ? C.success : C.border}`,
                              color: r.is_active ? C.success : C.textMuted,
                              borderRadius: 6,
                              padding: "0.22rem 0.55rem",
                              fontSize: "0.72rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              fontFamily: "inherit",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {togglingRuleId === r.id ? "…" : r.is_active ? "Active" : "Inactive"}
                          </button>

                          {/* Edit Rule */}
                          <button
                            type="button"
                            onClick={() => handleStartEdit(r)}
                            title="Edit rule text"
                            style={{
                              background: "none",
                              border: `1px solid ${C.border}`,
                              borderRadius: 6,
                              padding: "0.22rem 0.55rem",
                              fontSize: "0.72rem",
                              color: C.textSecondary,
                              cursor: "pointer",
                              fontFamily: "inherit",
                            }}
                          >
                            Edit
                          </button>

                          {/* Delete Rule */}
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(r.id)}
                            disabled={deletingRuleId === r.id}
                            title="Delete rule"
                            style={{
                              background: "none",
                              border: "1px solid rgba(239, 68, 68, 0.3)",
                              borderRadius: 6,
                              padding: "0.22rem 0.55rem",
                              fontSize: "0.72rem",
                              color: C.error,
                              cursor: "pointer",
                              fontFamily: "inherit",
                            }}
                          >
                            {deletingRuleId === r.id ? "…" : "Delete"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Apply Changes Section (Prominently shown when hasUnappliedChanges is true) */}
        {hasUnappliedChanges && (
          <div
            style={{
              padding: "1rem 1.15rem",
              borderRadius: 10,
              backgroundColor: "rgba(245, 158, 11, 0.08)",
              border: "1px solid rgba(245, 158, 11, 0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.85rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ fontSize: "1.2rem" }}>⚡</span>
              <div>
                <div style={{ fontSize: "0.84rem", fontWeight: 700, color: C.textPrimary }}>
                  Unapplied changes pending
                </div>
                <div style={{ fontSize: "0.74rem", color: C.textSecondary, marginTop: 2 }}>
                  Click Apply changes to compile rules into the live assistant.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleApplyChanges(false)}
              disabled={applyingChanges}
              style={{
                backgroundColor: "#f59e0b",
                color: "#ffffff",
                border: "none",
                borderRadius: 8,
                padding: "0.55rem 1.35rem",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: applyingChanges ? "default" : "pointer",
                opacity: applyingChanges ? 0.6 : 1,
                fontFamily: "inherit",
                boxShadow: "0 2px 8px rgba(245, 158, 11, 0.3)",
                transition: "all 0.15s ease",
              }}
            >
              {applyingChanges ? "Applying changes…" : "Apply changes"}
            </button>
          </div>
        )}

        {applyError && (
          <div
            style={{
              padding: "0.55rem 0.85rem",
              borderRadius: 6,
              backgroundColor: "rgba(239, 68, 68, 0.12)",
              border: `1px solid ${C.error}`,
              color: C.error,
              fontSize: "0.78rem",
            }}
          >
            {applyError}
          </div>
        )}
      </section>
  );
}
