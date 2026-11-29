"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { unsavedChangesStore } from "@/lib/unsaved-changes";
import { ChatbotPreview } from "./ChatbotPreview";
import ShopProductsCard from "./ShopProductsCard";
import ChatColourPicker, { MATCH_WEBSITE_COLOR } from "./ChatColourPicker";
import ShopSuggestionBanner from "./ShopSuggestionBanner";
import WebsiteConfirmBanner from "../_components/WebsiteConfirmBanner";
import AssistantCollage, { type SettingKey } from "./AssistantCollage";
import StarterQuestionsEditor from "./StarterQuestionsEditor";
import LiveSiteStatus from "../_components/SiteStatusChip";
import { Spinner } from "../_components/Loader";
import type { SubscriptionStatus } from "@/lib/types";

import { C, ROLES, validateCalendarLink } from "./shared";
import type { CalCredential, BotRulesListResponse } from "./shared";
import { useAssistantRules } from "./useAssistantRules";
import { useCalCredentials } from "./useCalCredentials";
import RulesCard from "./RulesCard";
import BookingCard from "./BookingCard";
import AssistantDialogs from "./AssistantDialogs";

export default function TestingPage() {
  const [role, setRole] = useState("hybrid");
  const [themeColor, setThemeColor] = useState("#FF4D00");
  const [calendarLink, setCalendarLink] = useState("");
  const [supportContact, setSupportContact] = useState("");
  // Role as last saved: the test chat follows the saved settings.
  const [savedRole, setSavedRole] = useState("hybrid");

  const [userRole, setUserRole] = useState("admin");

  // Collapsible Sections

  // Mobile Drawer State
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Two-State Chat Preview Lifecycle
  // False = Initial State (Idle Preview alongside config panel)
  // True = Active State (Expanded Two-Panel Testing Workspace)
  const [isChatExpanded, setIsChatExpanded] = useState(false);
  const [showConfigDrawerInExpanded, setShowConfigDrawerInExpanded] = useState(false);

  // Reset key incremented only when explicit conversation reset is requested
  const [chatResetKey, setChatResetKey] = useState(0);

  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [dirty, setDirty] = useState(false);
  const [calError, setCalError] = useState("");
  const [tenantSlug, setTenantSlug] = useState("");
  const [tenantName, setTenantName] = useState("Tigrid Technologies");

  // Bumped after saving so preview or directives refresh cleanly
  const [widgetKey, setWidgetKey] = useState(0);

  // Rules + special prompt, and Cal.com connections (moved to their own hooks).
  const rulesApi = useAssistantRules({ userRole, setToast, setWidgetKey, setChatResetKey });
  const { setPromptText, promptDirty, setIsCustomizedByAdmin, rules, setRules, setRulesLoading, hasUnappliedChanges, setHasUnappliedChanges, maxRules, setMaxRules } = rulesApi;
  const calApi = useCalCredentials({ setWidgetKey });
  const { setCalCredentials, setCalCredLoading } = calApi;

  // Plan switches (set by the super admin on the Packages page). A plan with no
  // feature list, the platform's own account and the super admin are never locked.
  const planHas = (code: string): boolean => {
    if (isSuperAdmin || tenantSlug === "ryxai") return true;
    const feats = subStatus?.plan?.features;
    if (!feats || feats.length === 0) return true;
    return feats.includes(code);
  };


  // Collage view: which setting is open in the side panel
  const [openSetting, setOpenSetting] = useState<SettingKey | null>(null);
  useEffect(() => {
    if (!openSetting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenSetting(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSetting]);

  const isSuperAdmin = userRole === "super_admin";

  // Colour shown in the test chat. "Match my website" uses the colour the chat
  // found on the owner's website (reported by the live widget); plans without
  // own branding, or sites not seen yet, use the standard navy.
  const [siteColor, setSiteColor] = useState<string | null>(null);
  const [hideBranding, setHideBranding] = useState(false);
  const [starterQuestions, setStarterQuestions] = useState<string[]>([]);
  const [followupQuestions, setFollowupQuestions] = useState<string[]>([]);
  // What the chat shows when no first questions are approved (same as the
  // website widget and the test chat).
  const starterBusinessName = (tenantName || "").trim().replace(/['’]s workspace$/i, "").trim() || "RYX AI";
  const defaultStarterQuestions =
    savedRole === "shop" || savedRole === "all"
      ? ["What do you sell?", "Show me your products", "How can I contact you?"]
      : [`What does ${starterBusinessName} do?`, `What are the services provided by ${starterBusinessName}?`, "Book a Demo/Call"];
  const [siteOrigin, setSiteOrigin] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .get<{ site_color?: string | null; origin?: string | null }>("/api/config/widget-status")
      .then((r) => {
        if (!alive) return;
        if (r.site_color && /^#[0-9a-f]{6}$/i.test(r.site_color)) setSiteColor(r.site_color);
        if (r.origin) setSiteOrigin(r.origin);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const matchingSite = themeColor.toLowerCase() === MATCH_WEBSITE_COLOR.toLowerCase();
  const previewColor = !planHas("custom_branding")
    ? "#0f172a"
    : matchingSite
      ? siteColor || "#0f172a"
      : themeColor;




  useEffect(() => {
    async function load() {
      // The panels below the page load these once the page is ready; start
      // them now so they arrive together instead of one round after another.
      api.prefetch("/api/analytics/app-performance", "/api/knowledge/website-suggestions", "/api/shop/store");
      try {
        const [dataRes, meRes, credsRes, statusRes, rulesRes] = await Promise.allSettled([
          api.get<{
            bot_role: string;
            calendar_link: string;
            theme_color: string;
            system_prompt_text: string;
            support_contact?: string;
            hide_branding?: boolean;
            starter_questions?: string[];
            followup_questions?: string[];
            is_customized_by_admin?: boolean;
          }>("/api/config/bot"),
          api.get<{ role?: string; tenant?: { slug: string; name?: string } }>("/api/auth/me"),
          api.get<CalCredential[]>("/api/config/cal/list"),
          api.get<SubscriptionStatus>("/api/payments/subscription-status"),
          api.get<BotRulesListResponse>("/api/config/rules"),
        ]);

        if (statusRes.status === "fulfilled") {
          setSubStatus(statusRes.value);
        }
        if (credsRes.status === "fulfilled") {
          setCalCredentials(credsRes.value || []);
        }
        if (meRes.status === "fulfilled") {
          if (meRes.value.role) setUserRole(meRes.value.role);
          const t = meRes.value.tenant;
          if (t?.slug) setTenantSlug(t.slug);
          if (t?.name) setTenantName(t.name);
        }
        if (rulesRes.status === "fulfilled") {
          setRules(rulesRes.value.rules || []);
          setHasUnappliedChanges(Boolean(rulesRes.value.has_unapplied_changes));
          setIsCustomizedByAdmin(Boolean(rulesRes.value.is_customized_by_admin));
          if (typeof rulesRes.value.max_rules === "number") {
            setMaxRules(rulesRes.value.max_rules);
          }
        }
        if (dataRes.status === "fulfilled") {
          const data = dataRes.value;
          setRole(data.bot_role || "hybrid");
          setSavedRole(data.bot_role || "hybrid");
          setSupportContact(data.support_contact || "");
          setHideBranding(!!data.hide_branding);
          setStarterQuestions(Array.isArray(data.starter_questions) ? data.starter_questions : []);
          setFollowupQuestions(Array.isArray(data.followup_questions) ? data.followup_questions : []);
          if (data.theme_color) {
            setThemeColor(data.theme_color);
          }
          if (data.calendar_link) {
            try {
              const url = new URL(data.calendar_link);
              url.searchParams.delete("theme");
              url.searchParams.delete("hideEventTypeDetails");
              url.searchParams.delete("embed");
              setCalendarLink(url.toString().replace(/\?$/, ""));
            } catch {
              setCalendarLink(data.calendar_link);
            }
          } else {
            setCalendarLink("");
          }
          setPromptText(data.system_prompt_text || "");
          if (typeof data.is_customized_by_admin === "boolean") {
            setIsCustomizedByAdmin(data.is_customized_by_admin);
          }
        }
      } catch (err) {
        console.error("Failed to load config", err);
      } finally {
        setCalCredLoading(false);
        setRulesLoading(false);
        setLoading(false);
      }
    }
    load();
    // State setters from the hooks never change, so this still runs once.
  }, [setCalCredLoading, setCalCredentials, setHasUnappliedChanges, setIsCustomizedByAdmin, setMaxRules, setPromptText, setRules, setRulesLoading]);

  // Warn before navigating away with unsaved edits or unapplied rules
  useEffect(() => {
    const isDirty = dirty || promptDirty || hasUnappliedChanges;
    unsavedChangesStore.setDirty(
      isDirty,
      "You have unapplied rule changes or unsaved assistant settings. Navigating away will not publish these changes. Are you sure you want to leave?"
    );
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => {
      window.removeEventListener("beforeunload", handler);
      unsavedChangesStore.setDirty(false);
    };
  }, [dirty, promptDirty, hasUnappliedChanges]);

  // Normal Configuration Save: Sends ONLY bot_role, theme_color, and calendar_link.
  async function save() {
    const validated = validateCalendarLink(calendarLink);
    if (!validated.ok) {
      setCalError(validated.reason);
      setToast("Fix the calendar URL before saving");
      setTimeout(() => setToast(""), 3000);
      return;
    }
    setCalError("");

    setSaving(true);
    try {
      let finalLink = validated.url;
      if (finalLink) {
        const urlObj = new URL(finalLink);
        urlObj.searchParams.set("theme", "auto");
        urlObj.searchParams.set("hideEventTypeDetails", "false");
        urlObj.searchParams.set("embed", "true");
        finalLink = urlObj.toString();
      }
      await api.post("/api/config/bot", {
        bot_role: role,
        calendar_link: finalLink,
        theme_color: themeColor,
        support_contact: supportContact.trim(),
        hide_branding: planHas("custom_branding") ? hideBranding : false,
        starter_questions: starterQuestions.map((q) => q.trim()).filter(Boolean),
        followup_questions: followupQuestions.map((q) => q.trim()).filter(Boolean),
      });
      setSavedRole(role);
      setToast("Configuration saved!");
      setTimeout(() => setToast(""), 3000);
      setDirty(false);
      setWidgetKey((k) => k + 1);
    } catch {
      setToast("Failed to save.");
      setTimeout(() => setToast(""), 3000);
    } finally {
      setSaving(false);
    }
  }



  // Action to reset testing back to State 1
  const handleResetTesting = () => {
    setIsChatExpanded(false);
    setShowConfigDrawerInExpanded(false);
    if (typeof window !== "undefined" && tenantSlug) {
      window.localStorage.removeItem(`ryx_preview_session_${tenantSlug}`);
    }
    setChatResetKey((k) => k + 1);
  };

  const selectedRole = ROLES.find((r) => r.key === role) || ROLES[0];

  if (loading || !tenantSlug) {
    return (
      <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Spinner size={32} stroke={3} label="Loading your assistant…" />
      </div>
    );
  }

  // Reusable Assistant Configuration Form Component.
  //  - page (idle):        header + banners + the collage of tiles
  //  - side panel:         only the one setting a tile opened (`only`)
  //  - expanded-chat side: every setting stacked (the full list)
  const renderConfigurationForms = (isDrawer = false, only?: SettingKey) => {
    const collage = !isDrawer && !only;
    const show = (k: SettingKey) => !collage && (!only || only === k);
    return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
      }}
    >
      {!only && (<>
      {/* Header Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem 0.75rem", flexWrap: "wrap", minWidth: 0 }}>
          <h1
            style={{
              fontSize: isDrawer ? "1.3rem" : "1.75rem",
              fontWeight: 700,
              color: C.textPrimary,
              margin: 0,
              letterSpacing: "-0.02em",
            }}
          >
            Set up your assistant
          </h1>
          {!isDrawer && <LiveSiteStatus />}
          {isDrawer && (
            <span
              style={{
                fontSize: "0.75rem",
                padding: "2px 8px",
                borderRadius: 6,
                backgroundColor: "rgba(255,255,255,0.08)",
                color: C.textSecondary,
              }}
            >
              Side View
            </span>
          )}
        </div>

        {/* Save Controls */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.85rem",
          }}
        >
          {dirty && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: "0.8rem",
                fontWeight: 600,
                color: C.warning,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  backgroundColor: C.warning,
                }}
              />
              Unsaved
            </span>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving}
            style={{
              backgroundColor: "var(--text-primary)",
              color: "var(--bg-card)",
              border: "none",
              borderRadius: 8,
              padding: "0.55rem 1.25rem",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: saving ? "default" : "pointer",
              opacity: saving ? 0.6 : 1,
              transition: "all 0.15s ease",
              fontFamily: "inherit",
              boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
            }}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      {/* The assistant was seen on a website: the owner confirms it first */}
      <WebsiteConfirmBanner />

      {/* Products found automatically on the owner's website: offer Shop mode
          (not when the saved role already shows products). */}
      {savedRole !== "shop" && savedRole !== "all" && (
      <ShopSuggestionBanner
        onAccepted={() => {
          setRole("shop");
          setSavedRole("shop");
          setWidgetKey((k) => k + 1);
          setToast("Shop mode is on");
          setTimeout(() => setToast(""), 3000);
        }}
      />
      )}
      </>)}

      {/* Everything at a glance: each tile opens its setting in the side panel */}
      {collage && (
        <AssistantCollage
          roles={ROLES}
          role={role}
          onRoleChange={(key) => {
            setRole(key);
            setDirty(true);
          }}
          themeColor={themeColor}
          siteColor={siteColor}
          starterQuestions={starterQuestions.map((q) => q.trim()).filter(Boolean)}
          supportContact={supportContact}
          calendarLink={calendarLink}
          rules={rules}
          maxRules={maxRules}
          isSuperAdmin={isSuperAdmin}
          onOpen={setOpenSetting}
          locked={{
            colour: !planHas("custom_branding"),
            booking: !planHas("cal_booking"),
          }}
        />
      )}

      {/* Card 1: Role Selection & Chat Colour */}
      {(show("role") || show("colour")) && (
      <section
        style={{
          backgroundColor: C.bgCard,
          border: `1px solid ${C.border}`,
          borderRadius: 14,
          padding: "1.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "1.5rem",
        }}
      >
        {/* Assistant Role */}
        {show("role") && (
        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.88rem",
              fontWeight: 600,
              color: C.textPrimary,
              marginBottom: "0.85rem",
            }}
          >
            What should your assistant do?
          </label>

          {/* 4 Compact Role Tabs */}
          <div
            className="role-tabs-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(118px, 1fr))",
              gap: "0.5rem",
            }}
          >
            {ROLES.map((r) => {
              const active = role === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setRole(r.key);
                    setDirty(true);
                  }}
                  style={{
                    cursor: "pointer",
                    borderRadius: 8,
                    padding: "0.65rem 0.5rem",
                    textAlign: "center",
                    backgroundColor: C.bgCard,
                    border: active
                      ? `1.5px solid ${C.textPrimary}`
                      : `1px solid ${C.border}`,
                    boxShadow: active ? "0 1px 3px rgba(15, 23, 42, 0.10)" : "none",
                    color: active ? C.textPrimary : C.textSecondary,
                    fontSize: "0.82rem",
                    fontWeight: active ? 600 : 500,
                    transition: "all 0.15s ease",
                    fontFamily: "inherit",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* Dynamic Role Description */}
          <p
            style={{
              fontSize: "0.8rem",
              color: C.textSecondary,
              marginTop: "0.75rem",
              marginBottom: 0,
              lineHeight: 1.45,
            }}
          >
            {selectedRole.desc}
          </p>
        </div>
        )}

        {/* Divider */}
        {show("role") && show("colour") && <div style={{ height: 1, backgroundColor: C.border }} />}

        {/* Chat colour: match the website, or choose a colour */}
        {show("colour") && (
        <ChatColourPicker
          value={themeColor}
          siteColor={siteColor}
          siteOrigin={siteOrigin}
          onChange={(hex) => {
            setThemeColor(hex);
            setDirty(true);
          }}
        />
        )}

        {/* Paid plans: hide "Powered by RYX AI" */}
        {show("colour") && (
          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              padding: "14px 16px",
              borderRadius: 14,
              border: `1px solid ${C.border}`,
              background: "var(--bg-card)",
              cursor: planHas("custom_branding") ? "pointer" : "default",
            }}
          >
            <span>
              <span style={{ display: "block", fontWeight: 700, fontSize: "0.86rem", color: "var(--text-primary)" }}>
                Hide &ldquo;Powered by RYX AI&rdquo;
              </span>
              <span style={{ display: "block", marginTop: 3, fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                {planHas("custom_branding")
                  ? "Your chat shows only your brand, with no RYX AI line at the bottom."
                  : "Available on the Basic and Advanced plans."}
              </span>
            </span>
            <span
              role="switch"
              aria-checked={planHas("custom_branding") && hideBranding}
              aria-disabled={!planHas("custom_branding")}
              tabIndex={planHas("custom_branding") ? 0 : -1}
              onClick={(e) => {
                e.preventDefault();
                if (!planHas("custom_branding")) return;
                setHideBranding((v) => !v);
                setDirty(true);
              }}
              onKeyDown={(e) => {
                if ((e.key === " " || e.key === "Enter") && planHas("custom_branding")) {
                  e.preventDefault();
                  setHideBranding((v) => !v);
                  setDirty(true);
                }
              }}
              style={{
                flex: "none",
                width: 40,
                height: 23,
                borderRadius: 999,
                position: "relative",
                background: planHas("custom_branding") && hideBranding ? "var(--text-primary)" : "var(--bg-hover)",
                opacity: planHas("custom_branding") ? 1 : 0.5,
                transition: "background .2s ease",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 3,
                  left: planHas("custom_branding") && hideBranding ? 20 : 3,
                  width: 17,
                  height: 17,
                  borderRadius: "50%",
                  background: planHas("custom_branding") && hideBranding ? "var(--bg-card)" : "var(--text-muted)",
                  transition: "left .2s ease, background .2s ease",
                }}
              />
            </span>
          </label>
        )}
      </section>
      )}

      {/* Shop mode: how visitors reach a person */}
      {show("starters") && (
        <section
          style={{
            backgroundColor: C.bgCard,
            border: `1px solid ${C.border}`,
            borderRadius: 14,
            padding: "1.25rem",
          }}
        >
          <StarterQuestionsEditor
            title="When the chat opens"
            value={starterQuestions}
            defaults={defaultStarterQuestions}
            onChange={(next) => {
              setStarterQuestions(next);
              setDirty(true);
            }}
          />
          <div style={{ height: 1, background: C.border, margin: "1.25rem 0" }} />
          <StarterQuestionsEditor
            title="After a reply"
            description="Up to 12 questions. After each answer the chat shows the two that fit the conversation best, never repeating one."
            max={12}
            value={followupQuestions}
            defaults={[]}
            emptyNote="The chat picks questions your website and files can answer. Add your own to choose them yourself."
            onChange={(next) => {
              setFollowupQuestions(next);
              setDirty(true);
            }}
          />
        </section>
      )}

      {show("support") && (role === "shop" || role === "all") && (
        <section
          style={{
            backgroundColor: C.bgCard,
            border: `1px solid ${C.border}`,
            borderRadius: 14,
            padding: "1.5rem",
          }}
        >
          <label
            style={{
              display: "block",
              fontSize: "0.88rem",
              fontWeight: 600,
              color: C.textPrimary,
              marginBottom: "0.35rem",
            }}
          >
            Support contact <span style={{ color: C.textMuted, fontWeight: 400 }}>(optional)</span>
          </label>
          <input
            type="text"
            value={supportContact}
            maxLength={500}
            onChange={(e) => {
              setSupportContact(e.target.value);
              setDirty(true);
            }}
            placeholder="e.g. WhatsApp +91 98765 43210 or support@yourshop.com"
            style={{
              width: "100%",
              backgroundColor: C.bgSurface,
              border: `1px solid ${C.border}`,
              borderRadius: 8,
              padding: "0.65rem 0.85rem",
              fontSize: "0.85rem",
              color: C.textPrimary,
              outline: "none",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          <p style={{ color: C.textMuted, fontSize: "0.75rem", marginTop: 6, marginBottom: 0, lineHeight: 1.5 }}>
            Shared when a customer needs a person (damaged item, refund, complaint). Leave it empty and the
            assistant will take the customer&apos;s name, email and problem instead. You&apos;ll find them on the Leads page.
          </p>
        </section>
      )}

      {/* Shop mode: import the store's products */}
      {show("products") && (role === "shop" || role === "all") && <ShopProductsCard wide={only === "products"} />}

      {/* Card 2: Tell us what to change (Natural Language Custom Rules) */}
      {show("rules") && (
      <RulesCard r={rulesApi} />
      )}

      {/* Card 3: Booking Link & More Options (booking parts not used by shops).
          A shop with nothing else to show here gets no empty box. */}
      {show("booking") && (role !== "shop" || isSuperAdmin) && (
      <BookingCard cal={calApi} r={rulesApi} role={role} isSuperAdmin={isSuperAdmin} calendarLink={calendarLink} setCalendarLink={setCalendarLink} calError={calError} setCalError={setCalError} setDirty={setDirty} />
      )}
    </div>
    );
  };

  const SETTING_TITLES: Record<SettingKey, string> = {
    role: "What it does",
    colour: "Chat colour",
    support: "Support contact",
    products: "Products",
    rules: "Rules",
    booking: role === "shop" ? "Advanced" : "Booking link",
    starters: "Suggested questions",
  };

  const SETTING_HINTS: Record<SettingKey, string> = {
    role: "The job your assistant does on your website",
    colour: "How the chat looks on your website",
    support: "Shared when a visitor needs a person",
    products: "What your assistant can recommend to shoppers",
    rules: "Plain-word rules for how your assistant replies",
    booking: role === "shop" ? "Platform and prompt options" : "Where visitors book a call with you",
    starters: "What visitors can tap when the chat opens and after each reply",
  };

  // One setting, opened from a collage tile, in a pop-up in the centre
  const renderSettingPanel = () =>
    openSetting && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={SETTING_TITLES[openSetting]}
        style={{ position: "fixed", inset: 0, zIndex: 1200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
      >
        <div
          onClick={() => setOpenSetting(null)}
          style={{ position: "absolute", inset: 0, background: "var(--scrim)", backdropFilter: "blur(2px)" }}
        />
        <div
          className="ryx-setting-panel"
          style={{
            position: "relative",
            width: openSetting === "products" ? "min(1200px, 100%)" : "min(760px, 100%)",
            maxHeight: "min(860px, calc(100vh - 48px))",
            background: C.bg,
            borderRadius: 20,
            overflow: "hidden",
            border: `1px solid ${C.border}`,
            boxShadow: "0 24px 64px rgba(15, 23, 42, 0.24)",
            display: "flex",
            flexDirection: "column",
            animation: "ryxPop .18s ease-out",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "1.15rem 1.5rem",
              borderBottom: `1px solid ${C.border}`,
              background: C.bgCard,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 650, letterSpacing: "-0.01em", color: C.textPrimary }}>
                {SETTING_TITLES[openSetting]}
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: "0.8rem", color: C.textMuted }}>{SETTING_HINTS[openSetting]}</p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpenSetting(null)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: `1px solid ${C.border}`,
                background: C.bgCard,
                color: C.textSecondary,
                cursor: "pointer",
                fontSize: "0.95rem",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem 1.4rem" }}>
            {renderConfigurationForms(false, openSetting)}
          </div>
          <style>{`@keyframes ryxPop { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }`}</style>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "0.6rem",
              padding: "0.9rem 1.4rem",
              borderTop: `1px solid ${C.border}`,
              background: C.bgCard,
            }}
          >
            {dirty ? (
              <span style={{ marginRight: "auto", fontSize: "0.8rem", fontWeight: 600, color: C.warning }}>
                Unsaved changes
              </span>
            ) : openSetting === "products" ? (
              <span style={{ marginRight: "auto", display: "inline-flex", alignItems: "center", gap: 7, fontSize: "0.78rem", color: C.textMuted }}>
                <span aria-hidden style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981" }} />
                Products refresh automatically every day
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setOpenSetting(null)}
              style={{
                padding: "0.62rem 1.35rem",
                borderRadius: 10,
                border: dirty ? `1px solid ${C.border}` : "1px solid var(--ink)",
                background: dirty ? C.bgCard : "var(--ink)",
                color: dirty ? C.textPrimary : "#fff",
                boxShadow: dirty ? "none" : "0 4px 12px rgba(15,23,42,.18)",
                fontSize: "0.85rem",
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Done
            </button>
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  await save();
                  setOpenSetting(null);
                }}
                style={{
                  padding: "0.6rem 1.15rem",
                  borderRadius: 9,
                  border: "none",
                  background: "var(--ink)",
                  color: "#fff",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: saving ? "default" : "pointer",
                  opacity: saving ? 0.7 : 1,
                  fontFamily: "inherit",
                }}
              >
                {saving ? "Saving…" : "Save"}
              </button>
            )}
          </div>
        </div>
      </div>
    );

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 1360,
        boxSizing: "border-box",
        margin: "0 auto",
        padding: "2rem 2rem 5rem 2rem",
        backgroundColor: C.bg,
        minHeight: "100vh",
        transition: "max-width 0.35s ease",
      }}
    >
      {/* Expired / Inactive Notice Banner */}
      {subStatus && !subStatus.is_active && (
        <div
          style={{
            marginBottom: "1.5rem",
            padding: "1.1rem 1.35rem",
            borderRadius: 12,
            border: "1px solid rgba(239, 68, 68, 0.4)",
            background:
              "linear-gradient(90deg, rgba(239, 68, 68, 0.14) 0%, rgba(239, 68, 68, 0.04) 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "1rem",
            boxShadow: "0 4px 20px rgba(239, 68, 68, 0.08)",
          }}
        >
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: "50%",
                background: "rgba(239, 68, 68, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.1rem",
                flexShrink: 0,
              }}
            >
              ⚠️
            </div>
            <div>
              <div
                style={{
                  color: "var(--text-primary)",
                  fontWeight: 700,
                  fontSize: "0.95rem",
                }}
              >
                {subStatus.subscription_status === "trial"
                  ? "3-Day Free Trial Expired — Live Widget Paused"
                  : "Subscription Inactive — Live Widget Paused"}
              </div>
              <div
                style={{
                  color: "var(--text-secondary)",
                  fontSize: "0.82rem",
                  marginTop: "0.2rem",
                }}
              >
                Your custom bot theme and configurations are saved, but live
                customer widget embedding is paused. Upgrade to reactivate
                public widget deployment.
              </div>
            </div>
          </div>
          <Link
            href="/workspace/billing"
            style={{
              padding: "0.55rem 1.1rem",
              background: "#ef4444",
              color: "#ffffff",
              borderRadius: 8,
              fontSize: "0.82rem",
              fontWeight: 700,
              textDecoration: "none",
              boxShadow: "0 2px 10px rgba(239, 68, 68, 0.4)",
            }}
          >
            Upgrade Plan Now →
          </Link>
        </div>
      )}

      {/* Top Control Bar for the Expanded Testing Workspace */}
      {isChatExpanded && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.85rem 1.25rem",
            backgroundColor: C.bgCard,
            borderRadius: 14,
            border: `1px solid ${C.border}`,
            marginBottom: "1.5rem",
            flexWrap: "wrap",
            gap: "1rem",
            animation: "workspaceFadeIn 0.35s ease",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            <button
              type="button"
              onClick={() => setShowConfigDrawerInExpanded((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                backgroundColor: showConfigDrawerInExpanded
                  ? C.accentDim
                  : C.bgSurface,
                color: showConfigDrawerInExpanded ? C.accent : C.textPrimary,
                border: `1px solid ${showConfigDrawerInExpanded ? C.accent : C.border}`,
                borderRadius: 8,
                padding: "0.5rem 1rem",
                fontSize: "0.82rem",
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                transition: "all 0.15s ease",
              }}
            >
              <span>⚙</span>
              <span>{showConfigDrawerInExpanded ? "Hide Settings" : "Assistant Settings"}</span>
            </button>

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: "0.78rem",
                color: hasUnappliedChanges ? C.warning : C.success,
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  backgroundColor: hasUnappliedChanges ? C.warning : C.success,
                }}
              />
              {hasUnappliedChanges ? "Draft Preview Active" : "Live Testing Active"}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
            {dirty && (
              <button
                type="button"
                onClick={save}
                disabled={saving}
                style={{
                  backgroundColor: "var(--text-primary)",
                  color: "var(--bg-card)",
                  border: "none",
                  borderRadius: 8,
                  padding: "0.5rem 1.15rem",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: saving ? "default" : "pointer",
                  opacity: saving ? 0.6 : 1,
                  fontFamily: "inherit",
                }}
              >
                {saving ? "Saving…" : "Save Changes"}
              </button>
            )}

            <button
              type="button"
              onClick={handleResetTesting}
              title="Reset conversation and return to idle preview"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                backgroundColor: "rgba(255, 255, 255, 0.06)",
                color: C.textSecondary,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: "0.5rem 1rem",
                fontSize: "0.82rem",
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.12)";
                e.currentTarget.style.color = C.textPrimary;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.06)";
                e.currentTarget.style.color = C.textSecondary;
              }}
            >
              <span>↺</span>
              <span>Reset Preview</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Layout Grid */}
      <div
        className={`agent-setup-grid ${isChatExpanded ? "expanded-view" : "idle-view"}`}
        style={{
          display: "flex",
          gap: isChatExpanded ? "1.5rem" : "2.25rem",
          alignItems: "flex-start",
          width: "100%",
          transition: "all 0.35s ease",
        }}
      >
        {/* Left Column: Configuration Forms */}
        {/* In idle mode: takes natural flex width. In expanded mode: shows only when drawer toggled */}
        {(!isChatExpanded || showConfigDrawerInExpanded) && (
          <div
            className="config-column"
            style={{
              flex: isChatExpanded ? "0 0 440px" : "1 1 0%",
              width: isChatExpanded ? 440 : "auto",
              minWidth: isChatExpanded ? 440 : 360,
              maxWidth: isChatExpanded ? 440 : "none",
              maxHeight: isChatExpanded ? "calc(100vh - 120px)" : "none",
              overflowY: isChatExpanded ? "auto" : "visible",
              backgroundColor: isChatExpanded ? C.bgSurface : "transparent",
              borderRadius: isChatExpanded ? 16 : 0,
              border: isChatExpanded ? `1px solid ${C.border}` : "none",
              padding: isChatExpanded ? "1.25rem" : 0,
              boxShadow: isChatExpanded ? "0 10px 30px rgba(0,0,0,0.25)" : "none",
              transition: "all 0.35s ease",
            }}
          >
            {renderConfigurationForms(isChatExpanded)}
          </div>
        )}

        {/* Right Column: Chatbot Workspace */}
        {/* In idle mode: 460px width. In expanded mode: 100% full width */}
        <div
          className="desktop-test-chat-col"
          style={{
            flex: isChatExpanded ? "1 1 100%" : "0 0 460px",
            width: isChatExpanded ? "100%" : 460,
            minWidth: 0,
            position: isChatExpanded ? "relative" : "sticky",
            top: isChatExpanded ? 0 : "1.5rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.85rem",
            transition: "all 0.35s ease",
          }}
        >
          {/* Header row: Test chat title + Ready indicator (Idle Mode Only) */}
          {!isChatExpanded && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 4px",
              }}
            >
              <span
                style={{
                  fontSize: "0.95rem",
                  fontWeight: 700,
                  color: C.textPrimary,
                }}
              >
                Test chat
              </span>

              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  color: hasUnappliedChanges ? C.warning : C.success,
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    backgroundColor: hasUnappliedChanges ? C.warning : C.success,
                  }}
                />
                {hasUnappliedChanges
                  ? "Draft changes active in preview"
                  : "Ready · updates when you save"}
              </div>
            </div>
          )}

          {/* Persistent ChatbotPreview - Never remounts on state transition */}
          <ChatbotPreview
            key={`preview_${widgetKey}_${chatResetKey}`}
            isShop={savedRole === "shop" || savedRole === "all"}
            themeColor={previewColor}
            hideBranding={planHas("custom_branding") && hideBranding}
            starterQuestions={starterQuestions.map((q) => q.trim()).filter(Boolean)}
            tenantName={tenantName}
            tenantSlug={tenantSlug}
            isExpanded={isChatExpanded}
            onExpandChange={(exp: boolean) => setIsChatExpanded(exp)}
            onReset={handleResetTesting}
            isSubscriptionActive={subStatus?.is_active ?? true}
            useDraft={hasUnappliedChanges}
          />
        </div>
      </div>

      {/* Mobile Fixed Bottom Action Bar */}
      <div
        className="mobile-bottom-bar"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          padding: "0.75rem 1rem",
          backgroundColor: C.bgCard,
          borderTop: `1px solid ${C.border}`,
          display: "none",
          alignItems: "center",
          gap: "0.75rem",
          zIndex: 40,
          boxShadow: "0 -2px 10px rgba(0,0,0,0.06)",
        }}
      >
        <button
          type="button"
          onClick={() => setMobileChatOpen(true)}
          style={{
            flex: 1,
            backgroundColor: C.bgSurface,
            color: C.textPrimary,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "0.65rem",
            fontSize: "0.85rem",
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Test chat
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          style={{
            flex: 1,
            backgroundColor: "var(--text-primary)",
            color: "var(--bg-card)",
            border: "none",
            borderRadius: 8,
            padding: "0.65rem",
            fontSize: "0.85rem",
            fontWeight: 600,
            cursor: saving ? "default" : "pointer",
            opacity: saving ? 0.6 : 1,
            fontFamily: "inherit",
          }}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>

      {/* Mobile Fullscreen Test Chat Modal */}
      {renderSettingPanel()}

      {mobileChatOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: C.bg,
            zIndex: 60,
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Mobile Modal Header */}
          <div
            style={{
              padding: "0.85rem 1.1rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${C.border}`,
              backgroundColor: C.bgCard,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  fontWeight: 700,
                  fontSize: "0.95rem",
                  color: C.textPrimary,
                }}
              >
                Test chat
              </span>
              <span
                style={{
                  fontSize: "0.72rem",
                  color: C.success,
                }}
              >
                ● Ready
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMobileChatOpen(false)}
              aria-label="Close test chat"
              style={{
                background: "none",
                border: "none",
                fontSize: "1.25rem",
                color: C.textMuted,
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              ✕
            </button>
          </div>

          {/* Modal Content */}
          <div
            style={{
              flex: 1,
              position: "relative",
              overflowY: "auto",
              padding: "0.75rem",
            }}
          >
            <ChatbotPreview
              isShop={savedRole === "shop" || savedRole === "all"}
              themeColor={previewColor}
              hideBranding={planHas("custom_branding") && hideBranding}
              starterQuestions={starterQuestions.map((q) => q.trim()).filter(Boolean)}
              tenantName={tenantName}
              tenantSlug={tenantSlug}
              isExpanded={isChatExpanded}
              onExpandChange={(exp: boolean) => setIsChatExpanded(exp)}
              onReset={handleResetTesting}
              isSubscriptionActive={subStatus?.is_active ?? true}
              useDraft={hasUnappliedChanges}
            />
          </div>
        </div>
      )}

      {/* Global Toast */}
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 70,
            backgroundColor:
              toast.toLowerCase().includes("fail") ||
              toast.toLowerCase().includes("error") ||
              toast.toLowerCase().includes("fix")
                ? C.error
                : C.success,
            color: "#ffffff",
            borderRadius: 8,
            padding: "0.65rem 1.25rem",
            fontSize: "0.85rem",
            fontWeight: 600,
            boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
          }}
        >
          {toast}
        </div>
      )}

      <AssistantDialogs cal={calApi} r={rulesApi} />

      {/* Responsive & Animation Styles */}
      <style jsx>{`
        @keyframes workspaceFadeIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        /* Small laptops: a narrower test chat so both columns fit. */
        @media (min-width: 1101px) and (max-width: 1280px) {
          .idle-view .desktop-test-chat-col {
            flex: 0 0 380px !important;
            width: 380px !important;
          }
          .idle-view .config-column {
            min-width: 0 !important;
          }
          .idle-view {
            gap: 1.5rem !important;
          }
        }
        /* Phones and tablets (incl. landscape): settings on top, test chat opens from the bottom bar. */
        @media (max-width: 1100px) {
          .desktop-test-chat-col {
            display: none !important;
          }
          .mobile-bottom-bar {
            display: flex !important;
          }
          .agent-setup-grid {
            flex-direction: column !important;
          }
          .config-column {
            min-width: 0 !important;
            width: 100% !important;
            flex: 1 1 auto !important;
          }
          .role-tabs-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }
      `}</style>
    </div>
  );
}
