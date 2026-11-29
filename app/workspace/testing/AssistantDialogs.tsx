"use client";

import { ConfirmDialog } from "../_components/ConfirmDialog";
import type { CalCredentials } from "./useCalCredentials";
import type { AssistantRules } from "./useAssistantRules";

/** Confirm dialogs of the Assistant page: Cal.com remove/disconnect and the super-admin override. */
export default function AssistantDialogs({ cal, r }: { cal: CalCredentials; r: AssistantRules }) {
  const { calDialogOpen, calDialogType, setCalDialogOpen, setCalDialogType, setCalDialogCredId, confirmRemoveCalCredential, confirmDisconnectCal } = cal;
  const { showSuperAdminOverrideModal, setShowSuperAdminOverrideModal, applyingChanges, handleApplyChanges } = r;
  return (
    <>
      {/* Cal.com Confirmation Dialogs */}
      <ConfirmDialog
        open={calDialogOpen && calDialogType === "remove"}
        eyebrow="Remove Credential"
        title="Remove Cal.com Credential?"
        description="This credential will be permanently removed. You can add it again later if needed."
        confirmLabel="Remove"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => {
          setCalDialogOpen(false);
          setCalDialogType(null);
          setCalDialogCredId(null);
        }}
        onConfirm={confirmRemoveCalCredential}
      />
      <ConfirmDialog
        open={calDialogOpen && calDialogType === "disconnect"}
        eyebrow="Disconnect Service"
        title="Disconnect Cal.com?"
        description="All Cal.com credentials will be removed from this tenant. You can reconnect and re-add credentials later."
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => {
          setCalDialogOpen(false);
          setCalDialogType(null);
        }}
        onConfirm={confirmDisconnectCal}
      />

      {/* Super Admin Override Confirmation Dialog */}
      <ConfirmDialog
        open={showSuperAdminOverrideModal}
        eyebrow="Super Admin Override"
        title="Override Super Admin Customization?"
        description="A platform Super Admin has previously customized the system prompt for this assistant. Applying changes now will overwrite the manual prompt and restore platform-managed rules. Do you want to force apply?"
        confirmLabel="Force Apply Changes"
        cancelLabel="Cancel"
        tone="warning"
        busy={applyingChanges}
        onCancel={() => setShowSuperAdminOverrideModal(false)}
        onConfirm={async () => {
          setShowSuperAdminOverrideModal(false);
          await handleApplyChanges(true);
        }}
      />
    </>
  );
}
