"use client";
import { attachEntryReceiptAction, setProjectCoverAction } from "@/domains/files/actions";
import { attachInvoiceAction } from "@/domains/purchases/actions";
import { FileUpload } from "./file-upload";

export function ReceiptUpload({ workspaceId, projectId, entryId, hasReceipt }: { workspaceId: string; projectId: string | null; entryId: string; hasReceipt: boolean }) {
  return <FileUpload workspaceId={workspaceId} projectId={projectId} kind="receipts" label={hasReceipt ? "Trocar comprovante" : "Anexar comprovante"}
    onUploaded={(p) => attachEntryReceiptAction(entryId, p)} />;
}

export function CoverUpload({ workspaceId, projectId, hasCover }: { workspaceId: string; projectId: string; hasCover: boolean }) {
  return <FileUpload workspaceId={workspaceId} projectId={projectId} kind="covers" accept="image/*" label={hasCover ? "Trocar foto" : "Adicionar foto de capa"}
    variant="soft" onUploaded={(p) => setProjectCoverAction(projectId, p)} />;
}

export function InvoiceUpload({ workspaceId, projectId, poId, hasInvoice }: { workspaceId: string; projectId: string; poId: string; hasInvoice: boolean }) {
  return <FileUpload workspaceId={workspaceId} projectId={projectId} kind="invoices" label={hasInvoice ? "Trocar nota fiscal" : "Anexar nota fiscal"}
    onUploaded={(p) => attachInvoiceAction(projectId, poId, p)} />;
}
