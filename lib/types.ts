// Shapes of the backend's API responses, shared by every page.

/** A subscription plan (GET /api/payments/plans, /api/admin/plans). */
export interface Plan {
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
  /** Admin list only: workspaces currently on this plan. */
  customer_count?: number | null;
}

/** GET /api/payments/subscription-status */
export interface SubscriptionStatus {
  subscription_status: "trial" | "active" | "expired" | "canceled" | string;
  is_active: boolean;
  plan: Plan | null;
  trial_ends_at?: string;
  subscription_ends_at?: string;
  days_remaining: number;
  message: string;
  messages_used?: number;
  messages_limit?: number;
}

/** GET /api/auth/me */
export interface UserInfo {
  id?: number;
  email?: string;
  name?: string;
  picture?: string;
  auth_provider?: string;
  role?: string;
  tenant?: {
    id: number;
    slug: string;
    name: string;
    subscription_status?: string;
    is_subscription_active?: boolean;
  } | null;
}
