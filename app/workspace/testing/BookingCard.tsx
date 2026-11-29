"use client";

import { useState } from "react";
import { C } from "./shared";
import type { CalCredentials } from "./useCalCredentials";
import type { AssistantRules } from "./useAssistantRules";

/** Booking link, Cal.com connections and (super admin) advanced prompt settings. */
export default function BookingCard({ cal, r, role, isSuperAdmin, calendarLink, setCalendarLink, calError, setCalError, setDirty }: { cal: CalCredentials; r: AssistantRules; role: string; isSuperAdmin: boolean; calendarLink: string; setCalendarLink: (v: string) => void; calError: string; setCalError: (v: string) => void; setDirty: (v: boolean) => void }) {
  const { calCredentials, calCredLoading, calCredApiKey, setCalCredApiKey, calCredEventTypeId, setCalCredEventTypeId, calCredSubmitting, calCredActionId, calCredMessage, calCredError, addCalCredential, activateCalCredential, removeCalCredential, disconnectCal, activeCred } = cal;
  const { promptText, setPromptText, savingPrompt, promptDirty, setPromptDirty, isCustomizedByAdmin, resettingPrompt, saveSystemPrompt, handleResetToPlatformManaged } = r;
  const [showBookingOptions, setShowBookingOptions] = useState(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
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
        {role !== "shop" && (
        <>
        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.88rem",
              fontWeight: 600,
              color: C.textPrimary,
              marginBottom: "0.35rem",
            }}
          >
            Booking link <span style={{ color: C.textMuted, fontWeight: 400 }}>(optional)</span>
          </label>
          <input
            type="text"
            value={calendarLink}
            onChange={(e) => {
              setCalendarLink(e.target.value);
              setDirty(true);
              if (calError) setCalError("");
            }}
            placeholder="https://cal.com/your-business/demo"
            style={{
              width: "100%",
              backgroundColor: C.bgSurface,
              border: `1px solid ${calError ? C.error : C.border}`,
              borderRadius: 8,
              padding: "0.65rem 0.85rem",
              fontSize: "0.85rem",
              color: C.textPrimary,
              outline: "none",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          {calError ? (
            <p
              style={{
                color: C.error,
                fontSize: "0.75rem",
                marginTop: 6,
                marginBottom: 0,
              }}
            >
              {calError}
            </p>
          ) : (
            <p
              style={{
                color: C.textMuted,
                fontSize: "0.75rem",
                marginTop: 6,
                marginBottom: 0,
              }}
            >
              Your Cal.com booking page. The assistant shares it when someone wants to book.
            </p>
          )}
        </div>

        {/* Collapsible: More booking options */}
        <div>
          <button
            type="button"
            onClick={() => setShowBookingOptions((prev) => !prev)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: C.textPrimary,
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontFamily: "inherit",
            }}
          >
            {showBookingOptions ? "Hide booking options ▴" : "More booking options ▾"}
          </button>

          {showBookingOptions && (
            <div
              style={{
                marginTop: "1rem",
                padding: "1.1rem",
                borderRadius: 10,
                backgroundColor: C.bgSurface,
                border: `1px solid ${C.border}`,
              }}
            >
              <h3
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  color: C.textPrimary,
                  margin: "0 0 4px 0",
                }}
              >
                Book automatically
              </h3>
              <p
                style={{
                  color: C.textMuted,
                  fontSize: "0.75rem",
                  lineHeight: 1.45,
                  margin: "0 0 1rem 0",
                }}
              >
                Let the assistant check your free times and make the booking itself. Needs a Cal.com API key.
              </p>

              {/* Feedback Message */}
              {(calCredMessage || calCredError) && (
                <div
                  style={{
                    border: `1px solid ${calCredError ? C.error : C.success}`,
                    backgroundColor: calCredError
                      ? "rgba(239, 68, 68, 0.12)"
                      : "rgba(16, 185, 129, 0.12)",
                    color: calCredError ? C.error : C.success,
                    borderRadius: 8,
                    padding: "0.55rem 0.75rem",
                    fontSize: "0.78rem",
                    marginBottom: "0.85rem",
                  }}
                >
                  {calCredError || calCredMessage}
                </div>
              )}

              {/* Connected Status Card */}
              {calCredLoading ? (
                <div style={{ color: C.textMuted, fontSize: "0.78rem", padding: "0.5rem 0" }}>
                  Loading Cal.com credentials…
                </div>
              ) : activeCred ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    padding: "0.85rem 1rem",
                    borderRadius: 8,
                    backgroundColor: C.bgCard,
                    border: `1px solid ${C.border}`,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          color: C.textPrimary,
                          fontSize: "0.85rem",
                          fontWeight: 700,
                        }}
                      >
                        {activeCred.name || "Primary Booking"}
                      </span>
                      <span
                        style={{
                          borderRadius: 999,
                          padding: "0.15rem 0.5rem",
                          backgroundColor: "rgba(16, 185, 129, 0.14)",
                          color: C.success,
                          fontSize: "0.7rem",
                          fontWeight: 700,
                        }}
                      >
                        Connected
                      </span>
                    </div>
                    <p
                      style={{
                        color: C.textMuted,
                        fontSize: "0.72rem",
                        margin: 0,
                      }}
                    >
                      Key ending {activeCred.api_key.slice(-4)} · Event {activeCred.event_type_id}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={disconnectCal}
                    disabled={calCredActionId === -1}
                    style={{
                      backgroundColor: "transparent",
                      color: C.error,
                      border: `1px solid ${C.error}`,
                      borderRadius: 6,
                      padding: "0.45rem 0.85rem",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: calCredActionId === -1 ? "default" : "pointer",
                      opacity: calCredActionId === -1 ? 0.55 : 1,
                      fontFamily: "inherit",
                    }}
                  >
                    {calCredActionId === -1 ? "Disconnecting…" : "Disconnect"}
                  </button>
                </div>
              ) : (
                /* Connect Form */
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "0.65rem",
                    }}
                  >
                    <div>
                      <label
                        style={{
                          display: "block",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: C.textPrimary,
                          marginBottom: 4,
                        }}
                      >
                        Cal.com API key
                      </label>
                      <input
                        type="password"
                        value={calCredApiKey}
                        onChange={(e) => setCalCredApiKey(e.target.value)}
                        placeholder="cal_live_…"
                        style={{
                          width: "100%",
                          backgroundColor: C.bgCard,
                          border: `1px solid ${C.border}`,
                          borderRadius: 6,
                          padding: "0.55rem 0.75rem",
                          fontSize: "0.8rem",
                          color: C.textPrimary,
                          outline: "none",
                          fontFamily: "inherit",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                    <div>
                      <label
                        style={{
                          display: "block",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: C.textPrimary,
                          marginBottom: 4,
                        }}
                      >
                        Event type ID
                      </label>
                      <input
                        type="text"
                        value={calCredEventTypeId}
                        onChange={(e) => setCalCredEventTypeId(e.target.value)}
                        placeholder="1234567"
                        style={{
                          width: "100%",
                          backgroundColor: C.bgCard,
                          border: `1px solid ${C.border}`,
                          borderRadius: 6,
                          padding: "0.55rem 0.75rem",
                          fontSize: "0.8rem",
                          color: C.textPrimary,
                          outline: "none",
                          fontFamily: "inherit",
                          boxSizing: "border-box",
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                    <button
                      type="button"
                      onClick={addCalCredential}
                      disabled={calCredSubmitting}
                      style={{
                        backgroundColor: "var(--ink)",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: 6,
                        padding: "0.55rem 1.1rem",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: calCredSubmitting ? "default" : "pointer",
                        opacity: calCredSubmitting ? 0.6 : 1,
                        fontFamily: "inherit",
                      }}
                    >
                      {calCredSubmitting ? "Connecting…" : "Connect"}
                    </button>
                  </div>
                </div>
              )}

              {/* Multi-credential list */}
              {calCredentials.length > 1 && (
                <div style={{ marginTop: "1rem", borderTop: `1px solid ${C.border}`, paddingTop: "0.85rem" }}>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: C.textMuted,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    All Connected Credentials
                  </span>
                  <div style={{ display: "grid", gap: "0.5rem", marginTop: "0.5rem" }}>
                    {calCredentials.map((cred) => (
                      <div
                        key={cred.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "0.5rem 0.75rem",
                          borderRadius: 6,
                          backgroundColor: C.bgCard,
                          border: `1px solid ${cred.is_active ? C.accent : C.border}`,
                          fontSize: "0.75rem",
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 600, color: C.textPrimary }}>
                            {cred.name}
                          </span>
                          <span style={{ color: C.textMuted, marginLeft: 8 }}>
                            ID: {cred.event_type_id}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          {!cred.is_active && (
                            <button
                              type="button"
                              onClick={() => activateCalCredential(cred.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: C.success,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontSize: "0.72rem",
                              }}
                            >
                              Activate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeCalCredential(cred.id)}
                            style={{
                              background: "none",
                              border: "none",
                              color: C.error,
                              fontWeight: 700,
                              cursor: "pointer",
                              fontSize: "0.72rem",
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        </>
        )}

        {/* Collapsible: Advanced Settings (Platform Super Admin Only) */}
        {isSuperAdmin && (
          <div>
            <button
              type="button"
              onClick={() => setShowAdvancedSettings((prev) => !prev)}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                color: C.textSecondary,
                fontSize: "0.82rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontFamily: "inherit",
              }}
            >
              {showAdvancedSettings ? "Hide advanced settings ▴" : "Advanced Settings ▾"}
            </button>

            {showAdvancedSettings && (
              <div
                style={{
                  marginTop: "1rem",
                  padding: "1.1rem",
                  borderRadius: 10,
                  backgroundColor: C.bgSurface,
                  border: `1px solid ${C.border}`,
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "0.75rem",
                      marginBottom: "0.85rem",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <h3
                          style={{
                            fontSize: "0.85rem",
                            fontWeight: 700,
                            color: C.textPrimary,
                            margin: 0,
                          }}
                        >
                          Core System Prompt
                        </h3>
                        <span
                          style={{
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            color: "var(--text-primary)",
                            backgroundColor: "color-mix(in srgb, var(--text-primary) 8%, transparent)",
                            padding: "1px 6px",
                            borderRadius: 4,
                          }}
                        >
                          Super Admin Only
                        </span>
                      </div>
                      <p
                        style={{
                          color: C.textMuted,
                          fontSize: "0.75rem",
                          margin: "4px 0 0 0",
                        }}
                      >
                        Platform-level assembled prompt. Manual edits will lock the prompt and prevent automatic rule compilation.
                      </p>
                    </div>
                  </div>

                  {/* Super Admin Lock Banner */}
                  {isCustomizedByAdmin && (
                    <div
                      style={{
                        marginBottom: "0.85rem",
                        padding: "0.75rem 0.9rem",
                        borderRadius: 8,
                        backgroundColor: "rgba(245, 158, 11, 0.1)",
                        border: "1px solid rgba(245, 158, 11, 0.35)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "0.65rem",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#d97706" }}>
                          ⚠️ Prompt Locked by Super Admin
                        </div>
                        <div style={{ fontSize: "0.72rem", color: C.textSecondary, marginTop: 2 }}>
                          Automated rule updates and knowledge base refreshes will not overwrite manual prompt edits.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetToPlatformManaged}
                        disabled={resettingPrompt}
                        style={{
                          backgroundColor: "transparent",
                          color: "#d97706",
                          border: "1px solid #d97706",
                          borderRadius: 6,
                          padding: "0.35rem 0.75rem",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          cursor: resettingPrompt ? "default" : "pointer",
                          opacity: resettingPrompt ? 0.6 : 1,
                          fontFamily: "inherit",
                        }}
                      >
                        {resettingPrompt ? "Resetting…" : "Reset to Platform Managed"}
                      </button>
                    </div>
                  )}

                  <textarea
                    value={promptText}
                    onChange={(e) => {
                      setPromptText(e.target.value);
                      setPromptDirty(true);
                    }}
                    rows={12}
                    style={{
                      width: "100%",
                      backgroundColor: C.bgCard,
                      border: `1px solid ${C.border}`,
                      borderRadius: 8,
                      padding: "0.85rem",
                      fontSize: "0.78rem",
                      lineHeight: 1.6,
                      color: C.textPrimary,
                      resize: "vertical",
                      outline: "none",
                      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                      boxSizing: "border-box",
                    }}
                  />

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "0.75rem",
                      marginTop: "0.85rem",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.72rem",
                        color: C.textMuted,
                      }}
                    >
                      Saving manual prompt changes locks the configuration from automatic overwrites.
                    </span>

                    <button
                      type="button"
                      onClick={saveSystemPrompt}
                      disabled={savingPrompt}
                      style={{
                        backgroundColor: promptDirty ? C.accent : "transparent",
                        color: promptDirty ? "#ffffff" : C.textSecondary,
                        border: `1px solid ${promptDirty ? C.accent : C.border}`,
                        borderRadius: 6,
                        padding: "0.45rem 1rem",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: savingPrompt ? "default" : "pointer",
                        opacity: savingPrompt ? 0.6 : 1,
                        fontFamily: "inherit",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {savingPrompt ? "Saving Prompt…" : "Save System Prompt"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
  );
}
