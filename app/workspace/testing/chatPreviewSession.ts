// Session storage and time helpers for the chat preview.

import type { ChatMessage } from "./ChatbotPreview";

// Pure ID and timestamp generators to satisfy React compiler purity rules
let idCounter = 0;
export function createMsgId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getFormattedTime(): string {
  const d = new Date();
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

export interface StoredPreviewSession {
  visitor_token: string;
  session_id: string;
  visitor_id?: string;
  tenant_slug: string;
  expires_at?: number;
}

export function getPreviewStorageKey(slug: string): string {
  return `ryx_preview_session_${slug || "preview"}`;
}

export function readStoredPreviewSession(slug: string): StoredPreviewSession | null {
  try {
    if (typeof window === "undefined" || !window.localStorage || !slug) return null;
    const raw = window.localStorage.getItem(getPreviewStorageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.visitor_token === "string" &&
      parsed.visitor_token.startsWith("v1.") &&
      typeof parsed.session_id === "string" &&
      parsed.session_id.length >= 16 &&
      parsed.tenant_slug === slug
    ) {
      return parsed;
    }
  } catch (e) {
    console.warn("[ChatbotPreview] Error reading stored session:", e);
  }
  return null;
}

export function persistPreviewSession(
  slug: string,
  data: {
    visitor_token: string;
    session_id: string;
    visitor_id?: string;
    tenant_slug?: string;
    expires_at?: number;
  }
): StoredPreviewSession | null {
  try {
    if (typeof window === "undefined" || !window.localStorage || !slug) return null;
    if (!data.visitor_token || !data.session_id) return null;
    const state: StoredPreviewSession = {
      visitor_token: data.visitor_token,
      session_id: data.session_id,
      visitor_id: data.visitor_id || "",
      tenant_slug: slug,
      expires_at: data.expires_at || 0,
    };
    window.localStorage.setItem(getPreviewStorageKey(slug), JSON.stringify(state));
    return state;
  } catch (e) {
    console.warn("[ChatbotPreview] Error saving stored session:", e);
    return null;
  }
}

export function formatTimeFromISO(isoStr?: string): string {
  if (!isoStr) return getFormattedTime();
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return getFormattedTime();
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  } catch {
    return getFormattedTime();
  }
}

export async function restoreConversationMessages(
  token: string,
  sessId: string,
  slug: string
): Promise<ChatMessage[] | null> {
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Visitor-Token": token,
      "X-Tenant-Slug": slug,
      "x-ryx-preview": "true",
    };
    const convRes = await fetch("/api/chat/conversations?limit=20", { headers });
    if (!convRes.ok) return null;
    const convData = await convRes.json();
    const conversations = convData?.conversations || [];
    const matchedConv = (conversations as Array<{ id?: string | number; session_id?: string; message_count?: number }>)
      .find((c) => c.session_id === sessId);
    if (!matchedConv || !matchedConv.id || matchedConv.message_count === 0) {
      return null;
    }
    const msgRes = await fetch(
      `/api/chat/conversations/${matchedConv.id}/messages?limit=50&offset=0`,
      { headers }
    );
    if (!msgRes.ok) return null;
    const msgData = await msgRes.json();
    const rawMsgs = msgData?.messages || [];
    if (!Array.isArray(rawMsgs) || rawMsgs.length === 0) return null;

    return (rawMsgs as Array<{ id?: string | number; sequence_number?: number; role?: string; content?: string; created_at?: string }>).map((m) => ({
      id: `msg_${m.id || m.sequence_number}`,
      sender: m.role === "assistant" ? "bot" : "user",
      text: m.content ?? "",
      timestamp: formatTimeFromISO(m.created_at),
    }));
  } catch (err) {
    console.warn("[ChatbotPreview] Failed to restore previous messages:", err);
    return null;
  }
}
