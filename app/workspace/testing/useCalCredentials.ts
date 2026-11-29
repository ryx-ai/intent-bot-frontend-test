"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import type { CalCredential } from "./shared";

/** Cal.com booking connections of the workspace. */
export function useCalCredentials({
  setWidgetKey,
}: {
  setWidgetKey: (fn: (k: number) => number) => void;
}) {
  const [calCredentials, setCalCredentials] = useState<CalCredential[]>([]);
  const [calCredLoading, setCalCredLoading] = useState(true);
  const [calCredName, setCalCredName] = useState("");
  const [calCredApiKey, setCalCredApiKey] = useState("");
  const [calCredEventTypeId, setCalCredEventTypeId] = useState("");
  const [calCredSubmitting, setCalCredSubmitting] = useState(false);
  const [calCredActionId, setCalCredActionId] = useState<number | null>(null);
  const [calCredMessage, setCalCredMessage] = useState("");
  const [calCredError, setCalCredError] = useState("");
  const [calDialogOpen, setCalDialogOpen] = useState(false);
  const [calDialogType, setCalDialogType] = useState<
    "disconnect" | "remove" | null
  >(null);
  const [calDialogCredId, setCalDialogCredId] = useState<number | null>(null);

  function showCalCredentialMessage(message: string, isError = false) {
    if (isError) {
      setCalCredError(message);
      setCalCredMessage("");
      setTimeout(() => setCalCredError(""), 4000);
      return;
    }
    setCalCredMessage(message);
    setCalCredError("");
    setTimeout(() => setCalCredMessage(""), 3000);
  }

  const loadCalCredentials = useCallback(async () => {
    setCalCredLoading(true);
    try {
      const creds = await api.get<CalCredential[]>("/api/config/cal/list");
      setCalCredentials(creds || []);
    } catch (err) {
      console.error("Failed to load Cal.com credentials", err);
      showCalCredentialMessage("Failed to load Cal.com credentials.", true);
    } finally {
      setCalCredLoading(false);
    }
  }, []);

  async function addCalCredential() {
    const calApiKey = calCredApiKey.trim();
    const eventTypeId = calCredEventTypeId.trim();
    const name = calCredName.trim() || "Primary Booking";

    if (!calApiKey || !eventTypeId) {
      showCalCredentialMessage(
        "API key and event type ID are required.",
        true,
      );
      return;
    }

    setCalCredSubmitting(true);
    try {
      const res = await api.post<{
        success?: boolean;
        id?: number;
        error?: string;
      }>("/api/config/verify-cal", {
        name,
        cal_api_key: calApiKey,
        cal_event_type_id: eventTypeId,
      });
      if (res?.success === false) {
        throw new Error(res.error || "Cal.com verification failed.");
      }
      setCalCredName("");
      setCalCredApiKey("");
      setCalCredEventTypeId("");
      showCalCredentialMessage("Cal.com connected successfully.");
      await loadCalCredentials();
      setWidgetKey((k) => k + 1);
    } catch (err) {
      console.error("Failed to add Cal.com credential", err);
      showCalCredentialMessage(
        "Verification failed. Check API key and event type ID.",
        true,
      );
    } finally {
      setCalCredSubmitting(false);
    }
  }

  async function activateCalCredential(id: number) {
    setCalCredActionId(id);
    try {
      await api.post(`/api/config/cal/activate/${id}`);
      showCalCredentialMessage("Active Cal.com credential updated.");
      await loadCalCredentials();
      setWidgetKey((k) => k + 1);
    } catch (err) {
      console.error("Failed to activate Cal.com credential", err);
      showCalCredentialMessage("Failed to activate credential.", true);
    } finally {
      setCalCredActionId(null);
    }
  }

  async function removeCalCredential(id: number) {
    setCalDialogType("remove");
    setCalDialogCredId(id);
    setCalDialogOpen(true);
  }

  async function confirmRemoveCalCredential() {
    if (!calDialogCredId) return;
    setCalDialogOpen(false);

    setCalCredActionId(calDialogCredId);
    try {
      await api.delete(`/api/config/cal/remove/${calDialogCredId}`);
      showCalCredentialMessage("Cal.com credential removed.");
      await loadCalCredentials();
      setWidgetKey((k) => k + 1);
    } catch (err) {
      console.error("Failed to remove Cal.com credential", err);
      showCalCredentialMessage("Failed to remove credential.", true);
    } finally {
      setCalCredActionId(null);
      setCalDialogCredId(null);
    }
  }

  async function disconnectCal() {
    setCalDialogType("disconnect");
    setCalDialogOpen(true);
  }

  async function confirmDisconnectCal() {
    setCalDialogOpen(false);

    setCalCredActionId(-1);
    try {
      await api.post("/api/config/cal/disconnect");
      showCalCredentialMessage("Cal.com disconnected for this tenant.");
      await loadCalCredentials();
      setWidgetKey((k) => k + 1);
    } catch (err) {
      console.error("Failed to disconnect Cal.com", err);
      showCalCredentialMessage("Failed to disconnect Cal.com.", true);
    } finally {
      setCalCredActionId(null);
    }
  }

  const activeCred =
    calCredentials.find((c) => c.is_active) ||
    (calCredentials.length > 0 ? calCredentials[0] : null);

  return {
    calCredentials,
    setCalCredentials,
    calCredLoading,
    setCalCredLoading,
    calCredName,
    setCalCredName,
    calCredApiKey,
    setCalCredApiKey,
    calCredEventTypeId,
    setCalCredEventTypeId,
    calCredSubmitting,
    setCalCredSubmitting,
    calCredActionId,
    setCalCredActionId,
    calCredMessage,
    setCalCredMessage,
    calCredError,
    setCalCredError,
    calDialogOpen,
    setCalDialogOpen,
    calDialogType,
    setCalDialogType,
    calDialogCredId,
    setCalDialogCredId,
    showCalCredentialMessage,
    loadCalCredentials,
    addCalCredential,
    activateCalCredential,
    removeCalCredential,
    confirmRemoveCalCredential,
    disconnectCal,
    confirmDisconnectCal,
    activeCred,
  };
}

export type CalCredentials = ReturnType<typeof useCalCredentials>;
