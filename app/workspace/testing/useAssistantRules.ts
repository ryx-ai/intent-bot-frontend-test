"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import type { ApplyChangesResponse, BotRule, BotRulesListResponse, GenerateRuleResponse } from "./shared";

/** Custom rules and the special (super-admin) prompt of the assistant. */
export function useAssistantRules({
  userRole,
  setToast,
  setWidgetKey,
  setChatResetKey,
}: {
  userRole: string;
  setToast: (msg: string) => void;
  setWidgetKey: (fn: (k: number) => number) => void;
  setChatResetKey: (fn: (k: number) => number) => void;
}) {
  // System Prompt & Super Admin Override State
  const [promptText, setPromptText] = useState("");
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [promptDirty, setPromptDirty] = useState(false);
  const [isCustomizedByAdmin, setIsCustomizedByAdmin] = useState(false);
  const [resettingPrompt, setResettingPrompt] = useState(false);

  // Custom Rules State (Tell us what to change)
  const [rules, setRules] = useState<BotRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [hasUnappliedChanges, setHasUnappliedChanges] = useState(false);
  const [maxRules, setMaxRules] = useState(15);
  const [ruleInstructionInput, setRuleInstructionInput] = useState("");
  const [addingRule, setAddingRule] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [editingRuleText, setEditingRuleText] = useState("");
  const [savingEditRule, setSavingEditRule] = useState(false);
  const [deletingRuleId, setDeletingRuleId] = useState<number | null>(null);
  const [togglingRuleId, setTogglingRuleId] = useState<number | null>(null);
  const [applyingChanges, setApplyingChanges] = useState(false);
  const [ruleError, setRuleError] = useState("");
  const [applyError, setApplyError] = useState("");
  const [showSuperAdminOverrideModal, setShowSuperAdminOverrideModal] = useState(false);

  const refreshRules = useCallback(async () => {
    try {
      const data = await api.get<BotRulesListResponse>("/api/config/rules");
      setRules(data.rules || []);
      setHasUnappliedChanges(Boolean(data.has_unapplied_changes));
      setIsCustomizedByAdmin(Boolean(data.is_customized_by_admin));
      if (typeof data.max_rules === "number") setMaxRules(data.max_rules);
    } catch (err) {
      console.error("Failed to refresh rules", err);
    }
  }, []);

  // Explicit System Prompt Save: Isolated save for prompt only (Super Admin)
  async function saveSystemPrompt() {
    if (!promptText.trim()) {
      const ok = window.confirm(
        "The prompt box is empty. Saving will remove your custom prompt and restore platform auto-assembly. Continue?",
      );
      if (!ok) return;
    }
    setSavingPrompt(true);
    try {
      await api.post("/api/config/bot", {
        system_prompt_text: promptText,
      });
      setToast("System prompt saved successfully! Configuration is now locked.");
      setTimeout(() => setToast(""), 4000);
      setPromptDirty(false);
      setIsCustomizedByAdmin(true);
      setWidgetKey((k) => k + 1);
    } catch (err: unknown) {
      let msg = "Failed to save system prompt.";
      if (err instanceof Error) {
        msg = err.message;
      } else if (
        err &&
        typeof err === "object" &&
        "detail" in err &&
        typeof (err as { detail: unknown }).detail === "string"
      ) {
        msg = (err as { detail: string }).detail;
      }
      setToast(msg);
      setTimeout(() => setToast(""), 4000);
    } finally {
      setSavingPrompt(false);
    }
  }

  // Natural Language Rule Creation
  async function handleAddRule(customText?: string) {
    const text = (customText ?? ruleInstructionInput).trim();
    if (!text) return;
    if (rules.length >= maxRules) {
      setRuleError(`Maximum limit of ${maxRules} rules reached.`);
      return;
    }
    setRuleError("");
    setAddingRule(true);
    try {
      const genRes = await api.post<GenerateRuleResponse>("/api/config/rules/generate", {
        request_text: text,
      });
      await api.post<BotRule>("/api/config/rules", {
        instruction_text: genRes.rule_text,
        original_request: text,
        category: genRes.category || "general",
        is_active: true,
      });
      setRuleInstructionInput("");
      await refreshRules();
      setToast("Rule added to drafts! Click 'Apply changes' to publish.");
      setTimeout(() => setToast(""), 4000);
    } catch (err: unknown) {
      let msg = "Failed to add rule.";
      if (err instanceof Error) {
        msg = err.message;
      } else if (
        err &&
        typeof err === "object" &&
        "detail" in err &&
        typeof (err as { detail: unknown }).detail === "string"
      ) {
        msg = (err as { detail: string }).detail;
      }
      setRuleError(msg);
    } finally {
      setAddingRule(false);
    }
  }

  async function handleToggleRule(rule: BotRule) {
    setTogglingRuleId(rule.id);
    try {
      await api.put(`/api/config/rules/${rule.id}`, {
        is_active: !rule.is_active,
      });
      await refreshRules();
      setToast(`Rule marked as ${!rule.is_active ? "active" : "inactive"}. Click Apply changes.`);
      setTimeout(() => setToast(""), 3000);
    } catch {
      setToast("Failed to update rule status.");
      setTimeout(() => setToast(""), 3000);
    } finally {
      setTogglingRuleId(null);
    }
  }

  function handleStartEdit(rule: BotRule) {
    setEditingRuleId(rule.id);
    setEditingRuleText(rule.instruction_text);
  }

  async function handleSaveEdit(ruleId: number) {
    if (!editingRuleText.trim()) return;
    setSavingEditRule(true);
    try {
      await api.put(`/api/config/rules/${ruleId}`, {
        instruction_text: editingRuleText.trim(),
      });
      setEditingRuleId(null);
      setEditingRuleText("");
      await refreshRules();
      setToast("Rule updated! Click 'Apply changes' to publish.");
      setTimeout(() => setToast(""), 3000);
    } catch {
      setToast("Failed to save rule edit.");
      setTimeout(() => setToast(""), 3000);
    } finally {
      setSavingEditRule(false);
    }
  }

  async function handleDeleteRule(ruleId: number) {
    const ok = window.confirm("Are you sure you want to delete this rule?");
    if (!ok) return;
    setDeletingRuleId(ruleId);
    try {
      await api.delete(`/api/config/rules/${ruleId}`);
      await refreshRules();
      setToast("Rule deleted. Click 'Apply changes' to publish.");
      setTimeout(() => setToast(""), 3000);
    } catch {
      setToast("Failed to delete rule.");
      setTimeout(() => setToast(""), 3000);
    } finally {
      setDeletingRuleId(null);
    }
  }

  async function handleApplyChanges(force = false) {
    setApplyingChanges(true);
    setApplyError("");
    try {
      const url = force ? "/api/config/rules/apply?force=true" : "/api/config/rules/apply";
      const res = await api.post<ApplyChangesResponse>(url, {});
      if (res && res.status === "blocked") {
        if (userRole === "super_admin") {
          setShowSuperAdminOverrideModal(true);
        } else {
          setApplyError(res.message || "Changes blocked: Super Admin prompt customization lock is active.");
        }
        return;
      }
      setToast(res?.message || "Changes applied! Assistant updated.");
      setTimeout(() => setToast(""), 4000);
      await refreshRules();
      try {
        const botData = await api.get<{ system_prompt_text?: string }>("/api/config/bot");
        if (botData?.system_prompt_text) {
          setPromptText(botData.system_prompt_text);
        }
      } catch {
        // ignore
      }
      setWidgetKey((k) => k + 1);
      setChatResetKey((k) => k + 1);
    } catch (err: unknown) {
      let msg = "Failed to apply changes.";
      if (err instanceof Error) {
        msg = err.message;
      } else if (
        err &&
        typeof err === "object" &&
        "detail" in err &&
        typeof (err as { detail: unknown }).detail === "string"
      ) {
        msg = (err as { detail: string }).detail;
      }
      setApplyError(msg);
    } finally {
      setApplyingChanges(false);
    }
  }

  async function handleResetToPlatformManaged() {
    const ok = window.confirm(
      "Resetting will clear the manual Super Admin prompt override and restore automatic platform prompt assembly from rules and knowledge. Continue?"
    );
    if (!ok) return;
    setResettingPrompt(true);
    try {
      await api.post("/api/config/bot", { reset_system_prompt: true });
      setIsCustomizedByAdmin(false);
      setToast("Prompt reset to platform-managed!");
      setTimeout(() => setToast(""), 4000);
      await refreshRules();
      try {
        const botData = await api.get<{ system_prompt_text?: string }>("/api/config/bot");
        setPromptText(botData?.system_prompt_text || "");
      } catch {
        // ignore
      }
      setWidgetKey((k) => k + 1);
      setChatResetKey((k) => k + 1);
    } catch {
      setToast("Failed to reset prompt override.");
      setTimeout(() => setToast(""), 3000);
    } finally {
      setResettingPrompt(false);
    }
  }

  return {
    promptText,
    setPromptText,
    savingPrompt,
    setSavingPrompt,
    promptDirty,
    setPromptDirty,
    isCustomizedByAdmin,
    setIsCustomizedByAdmin,
    resettingPrompt,
    setResettingPrompt,
    rules,
    setRules,
    rulesLoading,
    setRulesLoading,
    hasUnappliedChanges,
    setHasUnappliedChanges,
    maxRules,
    setMaxRules,
    ruleInstructionInput,
    setRuleInstructionInput,
    addingRule,
    setAddingRule,
    editingRuleId,
    setEditingRuleId,
    editingRuleText,
    setEditingRuleText,
    savingEditRule,
    setSavingEditRule,
    deletingRuleId,
    setDeletingRuleId,
    togglingRuleId,
    setTogglingRuleId,
    applyingChanges,
    setApplyingChanges,
    ruleError,
    setRuleError,
    applyError,
    setApplyError,
    showSuperAdminOverrideModal,
    setShowSuperAdminOverrideModal,
    refreshRules,
    saveSystemPrompt,
    handleAddRule,
    handleToggleRule,
    handleStartEdit,
    handleSaveEdit,
    handleDeleteRule,
    handleApplyChanges,
    handleResetToPlatformManaged,
  };
}

export type AssistantRules = ReturnType<typeof useAssistantRules>;
