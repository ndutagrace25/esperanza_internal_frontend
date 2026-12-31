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
import { InvoiceDialog } from "@/components/invoices/InvoiceDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAppSelector } from "@/lib/hooks";
import { usePaginatedList } from "@/lib/hooks/usePaginatedList";
import { invoiceService } from "@/lib/services/invoiceService";
import {
  formatDocumentDate,
  formatKes,
  isoDate,
} from "@/lib/utils/salesDocuments";
import { showSuccessAlert } from "@/lib/swal";
import type { Invoice, InvoiceStatus, SignedFilter } from "@/lib/types";
import { Ban, Download, Mail, Upload } from "lucide-react";

const FILTERS: { label: string; value: InvoiceStatus | SignedFilter | "" }[] = [
  { label: "All", value: "" },
  { label: "Issued", value: "ISSUED" },
  { label: "Void", value: "VOID" },
  { label: "Signed", value: "SIGNED" },
  { label: "Not signed", value: "UNSIGNED" },
];

const balanceOf = (invoice: Invoice) =>
  Math.max(0, Number(invoice.totalAmount) - Number(invoice.sale.paidAmount));

function emailMessage(invoice: Invoice): string {
  const balance = balanceOf(invoice);
  return [
    `Dear ${invoice.billToContact || invoice.billToName},`,
    balance > 0
      ? `Please find attached invoice ${invoice.invoiceNumber}. The balance due is ${formatKes(balance)}` +
        (invoice.dueDate
          ? `, payable by ${formatDocumentDate(invoice.dueDate)}.`
          : ".")
      : `Please find attached invoice ${invoice.invoiceNumber} for ${formatKes(invoice.totalAmount)}, which is fully paid. Thank you.`,
    "If you have any questions, simply reply to this email.",
    "Kind regards,",
  ].join("\n\n");
}

/** Payment state comes from the payments recorded on the sale */
function getBadge(invoice: Invoice): [string, string] {
  if (invoice.status === "VOID") {
    return ["Void", "text-slate-500 border-slate-300"];
  }
  if (invoice.sale.status === "CANCELLED") {
    return ["Sale cancelled", "text-red-600 border-red-300"];
  }
  if (balanceOf(invoice) === 0) {
    return ["Paid", "text-emerald-600 border-emerald-300"];
  }
  if (invoice.dueDate && invoice.dueDate.slice(0, 10) < isoDate()) {
    return ["Overdue", "text-red-600 border-red-300"];
  }
  return Number(invoice.sale.paidAmount) > 0
    ? ["Partly paid", "text-amber-600 border-amber-300"]
    : ["Unpaid", "text-blue-600 border-blue-300"];
}

export default function InvoicesPage() {
  const { employee } = useAppSelector((state) => state.auth);
  const isDirector = employee?.role?.name === "DIRECTOR";
  const list = usePaginatedList<Invoice, InvoiceStatus | SignedFilter>(
    invoiceService.getAll,
    { enabled: isDirector }
  );
  const [creating, setCreating] = useState(false);
  const [toVoid, setToVoid] = useState<Invoice | null>(null);
  const [reason, setReason] = useState("");
  const [toEmail, setToEmail] = useState<Invoice | null>(null);
  const [toSign, setToSign] = useState<Invoice | null>(null);

  if (!isDirector) return <DirectorsOnly />;

  const download = async (invoice: Invoice) => {
    try {
      list.setError(null);
      await invoiceService.downloadPdf(invoice);
    } catch {
      list.setError("Failed to download the invoice. Please try again.");
    }
  };

  return (
    <ListPage
      title="Invoices"
      subtitle="Invoices generated from sales."
      addLabel="New Invoice"
      onAdd={() => setCreating(true)}
      searchPlaceholder="Search by invoice, sale, client or product..."
      filters={FILTERS}
      list={list}
      emptyMessage="No invoices here yet."
      dialogs={
        <>
          {creating && (
            <InvoiceDialog
              onClose={() => setCreating(false)}
              onSaved={(invoice) => {
                setCreating(false);
                void list.reload();
                void download(invoice);
                void showSuccessAlert({
                  title: `Invoice ${invoice.invoiceNumber} generated`,
                });
              }}
            />
          )}
          {toEmail && (
            <EmailDocumentDialog
              title={`Email ${toEmail.invoiceNumber}`}
              documentNumber={toEmail.invoiceNumber}
              defaultEmail={toEmail.billToEmail ?? ""}
              defaultMessage={emailMessage(toEmail)}
              onClose={() => setToEmail(null)}
              onSend={async (email) => {
                const result = await invoiceService.email(toEmail.id, email);
                setToEmail(null);
                void showSuccessAlert({
                  title: `Invoice ${toEmail.invoiceNumber} sent`,
                  text: describeDelivery(email, result),
                });
              }}
            />
          )}
          {toSign && (
            <SignedUploadDialog
              title={`Signed copy of ${toSign.invoiceNumber}`}
              description={
                currentSigned(toSign.signedDocuments)
                  ? "The new file becomes the signed copy. The current one is kept as an earlier version."
                  : "Upload the copy the client signed. This does not mark the invoice as paid."
              }
              uploadLabel="Upload"
              onClose={() => setToSign(null)}
              onUpload={async (file) => {
                await uploadSignedDocument("invoices", toSign.id, file);
                setToSign(null);
                void list.reload();
                void showSuccessAlert({
                  title: `Signed copy of ${toSign.invoiceNumber} saved`,
                });
              }}
            />
          )}
          {toVoid && (
            <ConfirmDialog
              title={`Void ${toVoid.invoiceNumber}?`}
              description="Use this for an invoice raised in error or when the sale has changed. It keeps its number, and you can then issue a new invoice for the sale. This cannot be undone."
              confirmLabel="Void Invoice"
              destructive
              onClose={() => setToVoid(null)}
              onConfirm={async () => {
                if (!reason.trim()) throw new Error("Enter a reason");
                await invoiceService.void(toVoid.id, reason);
                setToVoid(null);
                void list.reload();
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="void-reason">Reason *</Label>
                <Textarea
                  id="void-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            </ConfirmDialog>
          )}
        </>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Client</TableHead>
            <TableHead className="hidden md:table-cell">Date</TableHead>
            <TableHead className="hidden lg:table-cell">Due</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="hidden sm:table-cell text-right">
              Balance
            </TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.rows.map((invoice) => {
            const [label, style] = getBadge(invoice);
            const isVoid = invoice.status === "VOID";
            const saleChanged =
              !isVoid &&
              Number(invoice.sale.totalAmount) !== Number(invoice.totalAmount);
            return (
              <TableRow key={invoice.id}>
                <TableCell className="whitespace-nowrap">
                  <div className="font-medium">{invoice.invoiceNumber}</div>
                  <div className="text-xs text-muted-foreground">
                    {invoice.sale.saleNumber}
                  </div>
                </TableCell>
                <TableCell className="font-medium">
                  {invoice.billToName}
                </TableCell>
                <TableCell className="hidden md:table-cell text-sm whitespace-nowrap">
                  {formatDocumentDate(invoice.invoiceDate)}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-sm whitespace-nowrap">
                  {invoice.dueDate ? formatDocumentDate(invoice.dueDate) : "—"}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {formatKes(invoice.totalAmount)}
                  {saleChanged && (
                    <div className="text-xs text-amber-600">
                      Sale is now {formatKes(invoice.sale.totalAmount)}
                    </div>
                  )}
                </TableCell>
                <TableCell className="hidden sm:table-cell text-right whitespace-nowrap">
                  {isVoid ? "—" : formatKes(balanceOf(invoice))}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={`${style} whitespace-nowrap`}
                    title={invoice.voidReason ?? undefined}
                  >
                    {label}
                  </Badge>
                  <SignedCopies
                    documents={invoice.signedDocuments}
                    documentNumber={invoice.invoiceNumber}
                    onError={list.setError}
                  />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    title="Download PDF"
                    aria-label={`Download ${invoice.invoiceNumber}`}
                    onClick={() => download(invoice)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  {!isVoid && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      title="Email to client"
                      aria-label={`Email ${invoice.invoiceNumber}`}
                      onClick={() => setToEmail(invoice)}
                    >
                      <Mail className="h-4 w-4" />
                    </Button>
                  )}
                  {!isVoid && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      title="Upload signed copy"
                      aria-label={`Upload signed copy of ${invoice.invoiceNumber}`}
                      onClick={() => setToSign(invoice)}
                    >
                      <Upload className="h-4 w-4" />
                    </Button>
                  )}
                  {!isVoid && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                      title="Void invoice"
                      aria-label={`Void ${invoice.invoiceNumber}`}
                      onClick={() => {
                        setReason("");
                        setToVoid(invoice);
                      }}
                    >
                      <Ban className="h-4 w-4" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </ListPage>
  );
}
