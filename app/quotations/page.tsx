"use client";

import { useState } from "react";
import { DirectorsOnly, ListPage } from "@/components/shared/ListPage";
import {
  currentSigned,
  SignedCopies,
  SignedUploadDialog,
} from "@/components/shared/SignedDocuments";
import { uploadSignedDocument } from "@/lib/services/signedDocumentService";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  describeDelivery,
  EmailDocumentDialog,
} from "@/components/shared/EmailDocumentDialog";
import { QuotationDialog } from "@/components/quotations/QuotationDialog";
import { InvoiceDialog } from "@/components/invoices/InvoiceDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/lib/hooks";
import { usePaginatedList } from "@/lib/hooks/usePaginatedList";
import { quotationService } from "@/lib/services/quotationService";
import { invoiceService } from "@/lib/services/invoiceService";
import { potentialClientService } from "@/lib/services/potentialClientService";
import {
  formatDocumentDate,
  formatKes,
  getErrorMessage,
  isoDate,
} from "@/lib/utils/salesDocuments";
import { showSuccessAlert } from "@/lib/swal";
import type { Quotation, QuotationStatus, SignedFilter } from "@/lib/types";
import {
  CheckCircle2,
  Download,
  Edit,
  MoreVertical,
  Receipt,
  Send,
  ShoppingCart,
  Trash2,
  Upload,
  UserCheck,
  XCircle,
} from "lucide-react";

const FILTERS: { label: string; value: QuotationStatus | SignedFilter | "" }[] = [
  { label: "All", value: "" },
  { label: "Draft", value: "DRAFT" },
  { label: "Sent", value: "SENT" },
  { label: "Accepted", value: "ACCEPTED" },
  { label: "Declined", value: "DECLINED" },
  { label: "Signed", value: "SIGNED" },
  { label: "Not signed", value: "UNSIGNED" },
];

const STATUS_BADGES: Record<QuotationStatus, [string, string]> = {
  DRAFT: ["Draft", "text-slate-500 border-slate-300"],
  SENT: ["Sent", "text-blue-600 border-blue-300"],
  ACCEPTED: ["Accepted", "text-emerald-600 border-emerald-300"],
  DECLINED: ["Declined", "text-red-600 border-red-300"],
};

function isExpired(q: Quotation): boolean {
  return (
    (q.status === "DRAFT" || q.status === "SENT") &&
    q.validUntil !== null &&
    q.validUntil.slice(0, 10) < isoDate()
  );
}

const recipientName = (q: Quotation) =>
  (q.client ?? q.potentialClient)?.companyName ?? "—";

function emailMessage(q: Quotation): string {
  const recipient = q.client ?? q.potentialClient;
  return [
    `Dear ${recipient?.contactPerson || recipient?.companyName || "Customer"},`,
    `Please find attached our quotation ${q.quotationNumber} for ${formatKes(q.totalAmount)}.` +
      (q.validUntil
        ? ` It is valid until ${formatDocumentDate(q.validUntil)}.`
        : ""),
    "If you have any questions or would like to go ahead, simply reply to this email.",
    "Kind regards,",
  ].join("\n\n");
}

type OpenDialog =
  | { type: "create" }
  | {
      type:
        | "edit"
        | "send"
        | "sign"
        | "delete"
        | "convertClient"
        | "convertSale"
        | "invoice";
      quotation: Quotation;
    };

export default function QuotationsPage() {
  const { employee } = useAppSelector((state) => state.auth);
  const isDirector = employee?.role?.name === "DIRECTOR";
  const list = usePaginatedList<Quotation, QuotationStatus | SignedFilter>(
    quotationService.getAll,
    { enabled: isDirector }
  );
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  if (!isDirector) return <DirectorsOnly />;

  const close = () => setDialog(null);
  const done = (title: string, text?: string) => {
    close();
    void list.reload();
    void showSuccessAlert({ title, text });
  };

  /** Row actions without a dialog: errors show at the top of the page */
  const run = async (action: () => Promise<unknown>, reload = true) => {
    try {
      list.setError(null);
      await action();
      if (reload) void list.reload();
    } catch (err) {
      list.setError(
        getErrorMessage(err, "Something went wrong. Please try again.")
      );
    }
  };

  const renderMenu = (q: Quotation) => {
    const invoice = q.sale?.invoices[0];
    const setStatus = (status: QuotationStatus) => () =>
      run(() => quotationService.setStatus(q.id, status));
    return (
      <DropdownMenuContent align="end" className="bg-white">
        <DropdownMenuItem
          onClick={() => run(() => quotationService.downloadPdf(q), false)}
        >
          <Download className="mr-2 h-4 w-4" />
          Download PDF
        </DropdownMenuItem>
        {!q.saleId && (
          <>
            <DropdownMenuItem
              onClick={() => setDialog({ type: "edit", quotation: q })}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            {(q.status === "DRAFT" || q.status === "SENT") && (
              <DropdownMenuItem
                onClick={() => setDialog({ type: "send", quotation: q })}
              >
                <Send className="mr-2 h-4 w-4" />
                {q.status === "DRAFT" ? "Send / Mark as Sent" : "Email Again"}
              </DropdownMenuItem>
            )}
            {q.status !== "ACCEPTED" && (
              <DropdownMenuItem
                onClick={() => setDialog({ type: "sign", quotation: q })}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Mark as Accepted
              </DropdownMenuItem>
            )}
            {q.status === "ACCEPTED" && (
              <DropdownMenuItem
                onClick={() => setDialog({ type: "convertSale", quotation: q })}
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                Convert to Sale
              </DropdownMenuItem>
            )}
            {q.status !== "DECLINED" && (
              <DropdownMenuItem onClick={setStatus("DECLINED")}>
                <XCircle className="mr-2 h-4 w-4" />
                Mark as Declined
              </DropdownMenuItem>
            )}
          </>
        )}
        {q.status === "ACCEPTED" && (
          <DropdownMenuItem
            onClick={() => setDialog({ type: "sign", quotation: q })}
          >
            <Upload className="mr-2 h-4 w-4" />
            {currentSigned(q.signedDocuments)
              ? "Replace Signed Copy"
              : "Upload Signed Copy"}
          </DropdownMenuItem>
        )}
        {!q.clientId && (
          <DropdownMenuItem
            onClick={() => setDialog({ type: "convertClient", quotation: q })}
          >
            <UserCheck className="mr-2 h-4 w-4" />
            Convert to Client
          </DropdownMenuItem>
        )}
        {q.sale && !invoice && q.sale.status !== "CANCELLED" && (
          <DropdownMenuItem
            onClick={() => setDialog({ type: "invoice", quotation: q })}
          >
            <Receipt className="mr-2 h-4 w-4" />
            Generate Invoice
          </DropdownMenuItem>
        )}
        {invoice && (
          <DropdownMenuItem
            onClick={() => run(() => invoiceService.downloadPdf(invoice), false)}
          >
            <Receipt className="mr-2 h-4 w-4" />
            Download Invoice
          </DropdownMenuItem>
        )}
        {!q.saleId && q.status === "DRAFT" && (
          <DropdownMenuItem
            onClick={() => setDialog({ type: "delete", quotation: q })}
            className="text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    );
  };

  return (
    <ListPage
      title="Quotations"
      subtitle="Prepare quotations, then turn accepted ones into sales."
      addLabel="New Quotation"
      onAdd={() => setDialog({ type: "create" })}
      searchPlaceholder="Search by number, client or product..."
      filters={FILTERS}
      list={list}
      emptyMessage="No quotations here yet."
      dialogs={
        <>
          {(dialog?.type === "create" || dialog?.type === "edit") && (
            <QuotationDialog
              quotation={dialog.type === "edit" ? dialog.quotation : undefined}
              onClose={close}
              onSaved={(q) => done(`Quotation ${q.quotationNumber} saved`)}
            />
          )}
          {dialog?.type === "send" && (
            <EmailDocumentDialog
              title={`Send ${dialog.quotation.quotationNumber}`}
              documentNumber={dialog.quotation.quotationNumber}
              defaultEmail={
                (dialog.quotation.client ?? dialog.quotation.potentialClient)
                  ?.email ?? ""
              }
              defaultMessage={emailMessage(dialog.quotation)}
              onClose={close}
              onSend={async (email) => {
                const result = await quotationService.email(
                  dialog.quotation.id,
                  email
                );
                done(
                  `Quotation ${dialog.quotation.quotationNumber} sent`,
                  describeDelivery(email, result)
                );
              }}
              onMarkOnly={
                dialog.quotation.status === "DRAFT"
                  ? async () => {
                      await quotationService.setStatus(
                        dialog.quotation.id,
                        "SENT"
                      );
                      close();
                      void list.reload();
                    }
                  : undefined
              }
            />
          )}
          {dialog?.type === "sign" && (
            <SignedUploadDialog
              title={
                dialog.quotation.status === "ACCEPTED"
                  ? `Signed copy of ${dialog.quotation.quotationNumber}`
                  : `Accept ${dialog.quotation.quotationNumber}`
              }
              description={
                dialog.quotation.status !== "ACCEPTED"
                  ? "Upload the copy the client signed. If they agreed another way, such as by phone, just mark it as accepted; you can add the signed copy later."
                  : currentSigned(dialog.quotation.signedDocuments)
                    ? "The new file becomes the signed copy. The current one is kept as an earlier version."
                    : "Upload the copy the client signed."
              }
              uploadLabel={
                dialog.quotation.status === "ACCEPTED"
                  ? "Upload"
                  : "Upload and Accept"
              }
              onClose={close}
              onUpload={async (file) => {
                await uploadSignedDocument(
                  "quotations",
                  dialog.quotation.id,
                  file
                );
                done(
                  `Signed copy of ${dialog.quotation.quotationNumber} saved`
                );
              }}
              withoutFile={
                dialog.quotation.status === "ACCEPTED"
                  ? undefined
                  : {
                      label: "Just Mark as Accepted",
                      action: async () => {
                        await quotationService.setStatus(
                          dialog.quotation.id,
                          "ACCEPTED"
                        );
                        close();
                        void list.reload();
                      },
                    }
              }
            />
          )}
          {dialog?.type === "delete" && (
            <ConfirmDialog
              title={`Delete ${dialog.quotation.quotationNumber}?`}
              description="This draft and its items are removed for good."
              confirmLabel="Delete"
              destructive
              onClose={close}
              onConfirm={async () => {
                await quotationService.delete(dialog.quotation.id);
                close();
                void list.reload();
              }}
            />
          )}
          {dialog?.type === "convertClient" &&
            dialog.quotation.potentialClientId && (
              <ConfirmDialog
                title={`Convert ${recipientName(dialog.quotation)} to a client?`}
                description="They move from Potential Clients to the Clients list, and all their quotations move with them. This cannot be undone."
                confirmLabel="Convert to Client"
                onClose={close}
                onConfirm={async () => {
                  await potentialClientService.convert(
                    dialog.quotation.potentialClientId!
                  );
                  done(`${recipientName(dialog.quotation)} is now a client`);
                }}
              />
            )}
          {dialog?.type === "convertSale" && (
            <ConfirmDialog
              title={`Convert ${dialog.quotation.quotationNumber} to a sale?`}
              description={
                <>
                  This creates a pending sale of{" "}
                  {formatKes(dialog.quotation.totalAmount)} for{" "}
                  {recipientName(dialog.quotation)} and locks the quotation.
                  {!dialog.quotation.clientId &&
                    " They are still a potential client, so they will be moved to the Clients list too."}{" "}
                  Unpaid sales are included in the monthly payment reminder SMS.
                </>
              }
              confirmLabel="Convert to Sale"
              onClose={close}
              onConfirm={async () => {
                const { sale } = await quotationService.convertToSale(
                  dialog.quotation.id
                );
                done(
                  `Sale ${sale.saleNumber} created`,
                  "You can now generate its invoice from the quotation's menu."
                );
              }}
            />
          )}
          {dialog?.type === "invoice" && dialog.quotation.sale && (
            <InvoiceDialog
              sale={dialog.quotation.sale}
              onClose={close}
              onSaved={(invoice) => {
                done(`Invoice ${invoice.invoiceNumber} generated`);
                void run(() => invoiceService.downloadPdf(invoice), false);
              }}
            />
          )}
        </>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Quotation</TableHead>
            <TableHead>Client</TableHead>
            <TableHead className="hidden md:table-cell">Date</TableHead>
            <TableHead className="hidden lg:table-cell">Valid Until</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-[50px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.rows.map((q) => {
            const [label, style] = STATUS_BADGES[q.status];
            return (
              <TableRow key={q.id}>
                <TableCell className="font-medium whitespace-nowrap">
                  {q.quotationNumber}
                </TableCell>
                <TableCell>
                  <div className="font-medium">{recipientName(q)}</div>
                  <div className="text-xs text-muted-foreground">
                    {q.clientId ? "Client" : "Potential client"}
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell text-sm whitespace-nowrap">
                  {formatDocumentDate(q.quotationDate)}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-sm whitespace-nowrap">
                  {q.validUntil ? formatDocumentDate(q.validUntil) : "—"}
                  {isExpired(q) && (
                    <span className="block text-xs text-red-600">Expired</span>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {formatKes(q.totalAmount)}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={style}>
                    {label}
                  </Badge>
                  {q.sale && (
                    <div className="mt-1 text-xs text-muted-foreground whitespace-nowrap">
                      {q.sale.saleNumber}
                      {q.sale.status === "CANCELLED" && " (cancelled)"}
                    </div>
                  )}
                  <SignedCopies
                    documents={q.signedDocuments}
                    documentNumber={q.quotationNumber}
                    onError={list.setError}
                  />
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        aria-label={`Actions for ${q.quotationNumber}`}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    {renderMenu(q)}
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </ListPage>
  );
}
