"use client";

import { useState } from "react";
import AsyncSelect from "react-select/async";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { saleService } from "@/lib/services/saleService";
import { invoiceService } from "@/lib/services/invoiceService";
import { formatKes, getErrorMessage, isoDate } from "@/lib/utils/salesDocuments";
import type { Invoice } from "@/lib/types";

type SaleOption = { value: string; label: string };

async function searchSales(search: string): Promise<SaleOption[]> {
  const result = await saleService.getAll({
    limit: 50,
    ...(search.trim() && { search: search.trim() }),
  });
  return result.data
    .filter((sale) => sale.status !== "CANCELLED")
    .map((sale) => ({
      value: sale.id,
      label: `${sale.saleNumber} · ${sale.client.companyName} · ${formatKes(sale.totalAmount)}`,
    }));
}

interface InvoiceDialogProps {
  /** Invoice this sale; when left out the user picks one */
  sale?: { id: string; saleNumber: string };
  onClose: () => void;
  onSaved: (invoice: Invoice) => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function InvoiceDialog({ sale, onClose, onSaved }: InvoiceDialogProps) {
  const [selected, setSelected] = useState<SaleOption | null>(
    sale ? { value: sale.id, label: sale.saleNumber } : null
  );
  const [invoiceDate, setInvoiceDate] = useState(isoDate());
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) {
      setError("Choose the sale to invoice");
      return;
    }
    if (!invoiceDate) {
      setError("Invoice date is required");
      return;
    }
    if (dueDate && dueDate < invoiceDate) {
      setError("Due date cannot be before the invoice date");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      onSaved(
        await invoiceService.create({
          saleId: selected.value,
          invoiceDate,
          dueDate: dueDate || null,
          description,
          notes,
        })
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to generate the invoice"));
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>
            {sale ? `Invoice ${sale.saleNumber}` : "New Invoice"}
          </DialogTitle>
          <DialogDescription>
            Items, prices and client details are copied from the sale. Payments
            already recorded on the sale are deducted from the balance.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {!sale && (
            <div className="space-y-2">
              <Label htmlFor="invoice-sale">Sale *</Label>
              <AsyncSelect<SaleOption>
                inputId="invoice-sale"
                instanceId="invoice-sale"
                cacheOptions
                defaultOptions
                loadOptions={searchSales}
                value={selected}
                onChange={setSelected}
                placeholder="Search by sale number or client"
                isDisabled={submitting}
                styles={{ menu: (base) => ({ ...base, zIndex: 9999 }) }}
              />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoice-date">Invoice Date *</Label>
              <Input
                id="invoice-date"
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invoice-due">Due Date</Label>
              <Input
                id="invoice-due"
                type="date"
                min={invoiceDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="invoice-description">Description</Label>
            <Textarea
              id="invoice-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invoice-notes">Payment Details and Notes</Label>
            <Textarea
              id="invoice-notes"
              rows={3}
              placeholder="e.g. bank account or M-Pesa paybill. Shown on the PDF."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={submitting}
            />
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="font-medium text-red-500">
                {error}
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate Invoice
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
