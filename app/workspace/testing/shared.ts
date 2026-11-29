// Constants and types shared by the Assistant page and its parts.

// Design tokens mapped to CSS variables
export const C = {
  bg: "var(--bg)",
  bgSurface: "var(--bg-surface)",
  bgCard: "var(--bg-card)",
  bgHover: "var(--bg-hover)",
  border: "var(--border)",
  accent: "var(--accent)",
  accentDim: "var(--accent-dim)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  error: "var(--error)",
  success: "var(--success)",
  warning: "#f59e0b",
};

export const ROLES = [
  {
    key: "all",
    label: "All-rounder",
    desc: "Does everything: answers questions, shows your products (if you have a store), helps people buy, and books demos or calls when someone asks.",
  },
  {
    key: "hybrid",
    label: "Sales + Support",
    desc: "Answers questions and gently guides people to buy or book.",
  },
  {
    key: "sales",
    label: "Sales",
    desc: "Aggressive qualification and booking. Every message pushes the funnel.",
  },
  {
    key: "support",
    label: "Support",
    desc: "Resolves questions without aggressive selling. Soft CTAs only.",
  },
  {
    key: "booking",
    label: "Demo booking",
    desc: "Focuses only on collecting Name, Email & Time for a demo.",
  },
  {
    key: "shop",
    label: "Shop assistant",
    desc: "For online shops: helps visitors find products and answers shipping, returns and order questions. Never offers demos or calls.",
  },
];

// Empty input -> booking disabled. Otherwise must be a parseable http(s) URL.
export function validateCalendarLink(
  raw: string,
): { ok: true; url: string } | { ok: false; reason: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: "" };
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") {
      return { ok: false, reason: "Use an http:// or https:// URL" };
    }
    if (!u.hostname || !u.hostname.includes(".")) {
      return {
        ok: false,
        reason: "Enter a complete URL (e.g. https://cal.com/you/demo)",
      };
    }
    return { ok: true, url: candidate };
  } catch {
    return { ok: false, reason: "Not a valid URL" };
  }
}

export type CalCredential = {
  id: number;
  name: string;
  api_key: string;
  event_type_id: string;
  is_active: boolean;
  created_at: string;
};

export interface BotRule {
  id: number;
  tenant_id: number;
  instruction_text: string;
  original_request?: string | null;
  category: string;
  is_active: boolean;
  display_order: number;
  is_applied: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BotRulesListResponse {
  rules: BotRule[];
  has_unapplied_changes: boolean;
  is_customized_by_admin: boolean;
  total_count: number;
  max_rules: number;
}

export interface GenerateRuleResponse {
  rule_text: string;
  category: string;
  status: string;
}

export interface ApplyChangesResponse {
  status: "success" | "blocked" | string;
  message: string;
  rules_applied_count: number;
  effective_prompt?: string;
}

export const EXAMPLE_CHIPS = [
  "Don't share pricing",
  "Keep replies short",
  "Reply in Malayalam",
];
