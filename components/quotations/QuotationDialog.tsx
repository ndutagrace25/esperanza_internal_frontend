"use client";

import { useEffect, useRef, useState } from "react";
import Select from "react-select";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  RichTextEditor,
  richTextToPlain,
  type RichTextEditorHandle,
} from "@/components/shared/RichTextEditor";
import { PotentialClientDialog } from "@/components/potential-clients/PotentialClientDialog";
import { useClients } from "@/lib/hooks/useClients";
import { useProducts } from "@/lib/hooks/useProducts";
import { potentialClientService } from "@/lib/services/potentialClientService";
import {
  quotationService,
  type PreviousTerms,
  type QuotationData,
} from "@/lib/services/quotationService";
import {
  formatDocumentDate,
  formatKes,
  getErrorMessage,
  isoDate,
} from "@/lib/utils/salesDocuments";
import type { PotentialClient, Quotation } from "@/lib/types";

type Option = { value: string; label: string };
type Recipient = Option & { kind: "potentialClientId" | "clientId" };
type ItemRow = {
  key: number;
  product: Option | null;
  description: string;
  quantity: string;
  unitPrice: string;
};

const VALID_DAYS = 30;

const selectStyles = {
  control: (base: object) => ({ ...base, minHeight: "40px" }),
  menu: (base: object) => ({ ...base, zIndex: 9999 }),
};

const leadOption = (lead: { id: string; companyName: string }): Recipient => ({
  value: lead.id,
  label: lead.companyName,
  kind: "potentialClientId",
});

let nextKey = 0;
const emptyRow = (): ItemRow => ({
  key: nextKey++,
  product: null,
  description: "",
  quantity: "1",
  unitPrice: "",
});

const lineTotal = (row: ItemRow) =>
  Math.round((Number(row.quantity) || 0) * (Number(row.unitPrice) || 0) * 100) /
  100;

function initialRecipient(
  quotation?: Quotation,
  lead?: PotentialClient
): Recipient | null {
  if (quotation?.client) {
    return {
      value: quotation.client.id,
      label: quotation.client.companyName,
      kind: "clientId",
    };
  }
  const potential = quotation?.potentialClient ?? lead;
  return potential ? leadOption(potential) : null;
}

interface QuotationDialogProps {
  /** When set, the dialog edits this quotation; otherwise it creates one */
  quotation?: Quotation;
  /** Preselects who a new quotation is for */
  forPotentialClient?: PotentialClient;
  onClose: () => void;
  onSaved: (quotation: Quotation) => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function QuotationDialog({
  quotation,
  forPotentialClient,
  onClose,
  onSaved,
}: QuotationDialogProps) {
  const { clients, isLoading: clientsLoading } = useClients();
  const {
    products,
    isLoading: productsLoading,
    error: productsError,
  } = useProducts();
  const [leads, setLeads] = useState<PotentialClient[]>([]);
  const [startRecipient] = useState(() =>
    initialRecipient(quotation, forPotentialClient)
  );
  const [recipient, setRecipient] = useState(startRecipient);
  const [quotationDate, setQuotationDate] = useState(
    quotation?.quotationDate.slice(0, 10) ?? isoDate()
  );
  const [validUntil, setValidUntil] = useState(
    quotation ? quotation.validUntil?.slice(0, 10) ?? "" : isoDate(VALID_DAYS)
  );
  const [description, setDescription] = useState(quotation?.description ?? "");
  const [terms, setTerms] = useState(quotation?.terms ?? "");
  const [rows, setRows] = useState<ItemRow[]>(
    () =>
      quotation?.items.map((item) => ({
        key: nextKey++,
        product: { value: item.productId, label: item.product.name },
        description: item.description ?? "",
        quantity: String(item.quantity),
        unitPrice: String(Number(item.unitPrice)),
      })) ?? [emptyRow()]
  );
  // null while loading
  const [previousTerms, setPreviousTerms] = useState<PreviousTerms[] | null>(
    null
  );
  const [termsLoadFailed, setTermsLoadFailed] = useState(false);
  const termsEditor = useRef<RichTextEditorHandle>(null);
  const [addingLead, setAddingLead] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    potentialClientService
      .getAll({ status: "ACTIVE", limit: 100 })
      .then((result) => setLeads(result.data))
      .catch(() => setError("Failed to load potential clients"));
    // Optional extra: without it the user simply writes the terms
    quotationService
      .getPreviousTerms()
      .then(setPreviousTerms)
      .catch(() => {
        setPreviousTerms([]);
        setTermsLoadFailed(true);
      });
  }, []);

  const recipientOptions = [
    { label: "Potential clients", options: leads.map(leadOption) },
    {
      label: "Existing clients",
      options: clients.map(
        (client): Recipient => ({
          value: client.id,
          label: client.companyName,
          kind: "clientId",
        })
      ),
    },
  ];
  const productOptions = products.map((p) => ({ value: p.id, label: p.name }));
  const grandTotal = rows.reduce((sum, row) => sum + lineTotal(row), 0);

  const updateRow = (key: number, changes: Partial<ItemRow>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...changes } : row))
    );

  const validate = (): string | null => {
    if (!recipient) return "Choose who the quotation is for";
    if (!quotationDate) return "Quotation date is required";
    if (validUntil && validUntil < quotationDate) {
      return "Valid until cannot be before the quotation date";
    }
    if (rows.length === 0) return "Add at least one item";
    for (const [index, row] of rows.entries()) {
      const quantity = Number(row.quantity);
      if (!row.product) return `Item ${index + 1}: choose a product`;
      if (!Number.isInteger(quantity) || quantity < 1) {
        return `Item ${index + 1}: quantity must be a whole number of at least 1`;
      }
      if (!(Number(row.unitPrice) > 0)) {
        return `Item ${index + 1}: unit price must be greater than 0`;
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validate();
    if (problem || !recipient) {
      setError(problem);
      return;
    }
    const recipientChanged =
      !quotation || recipient.value !== startRecipient?.value;
    const data: QuotationData = {
      ...(recipientChanged && { [recipient.kind]: recipient.value }),
      quotationDate,
      validUntil: validUntil || null,
      description,
      terms,
      items: rows.map((row) => ({
        productId: row.product!.value,
        description: row.description,
        quantity: Number(row.quantity),
        unitPrice: row.unitPrice,
      })),
    };
    setSubmitting(true);
    setError(null);
    try {
      onSaved(
        quotation
          ? await quotationService.update(quotation.id, data)
          : await quotationService.create(data)
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save the quotation"));
      setSubmitting(false);
    }
  };

  const wasAnswered =
    quotation?.status === "ACCEPTED" || quotation?.status === "DECLINED";

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
      <DialogContent className="max-w-5xl max-h-[94vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>
            {quotation
              ? `Edit Quotation ${quotation.quotationNumber}`
              : "New Quotation"}
          </DialogTitle>
          <DialogDescription>
            {wasAnswered
              ? `This quotation was ${quotation.status.toLowerCase()}. Saving changes puts it back to draft, so mark it as accepted again once the client agrees.`
              : "Add products and prices. Totals are worked out for you."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="quotation-recipient">Quotation For *</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAddingLead(true)}
                disabled={submitting}
              >
                <Plus className="mr-1 h-4 w-4" />
                New potential client
              </Button>
            </div>
            <Select<Recipient, false, { label: string; options: Recipient[] }>
              inputId="quotation-recipient"
              instanceId="quotation-recipient"
              options={recipientOptions}
              value={recipient}
              onChange={setRecipient}
              placeholder="Select a potential or existing client"
              isDisabled={submitting}
              isLoading={clientsLoading}
              styles={selectStyles}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quotation-date">Quotation Date *</Label>
              <Input
                id="quotation-date"
                type="date"
                value={quotationDate}
                onChange={(e) => setQuotationDate(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quotation-valid">Valid Until</Label>
              <Input
                id="quotation-valid"
                type="date"
                min={quotationDate}
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <RichTextEditor
              label="Description"
              initialValue={quotation?.description ?? ""}
              onChange={setDescription}
              disabled={submitting}
              heightClass="h-56"
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-lg font-semibold">Items *</h3>
            {productsError && (
              <p className="text-sm text-red-500">{productsError}</p>
            )}
            {rows.map((row, index) => (
              <div
                key={row.key}
                className="border rounded-lg p-4 space-y-3 bg-gray-50"
              >
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end">
                  <div className="col-span-2 md:col-span-5 space-y-1">
                    <Label htmlFor={`item-product-${row.key}`}>
                      Product {index + 1}
                    </Label>
                    <Select<Option>
                      inputId={`item-product-${row.key}`}
                      instanceId={`item-product-${row.key}`}
                      options={productOptions}
                      value={row.product}
                      onChange={(product) => updateRow(row.key, { product })}
                      placeholder="Select product"
                      isDisabled={submitting}
                      isLoading={productsLoading}
                      styles={selectStyles}
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label htmlFor={`item-qty-${row.key}`}>Quantity</Label>
                    <Input
                      id={`item-qty-${row.key}`}
                      type="number"
                      min="1"
                      step="1"
                      value={row.quantity}
                      onChange={(e) =>
                        updateRow(row.key, { quantity: e.target.value })
                      }
                      disabled={submitting}
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label htmlFor={`item-price-${row.key}`}>
                      Unit Price
                    </Label>
                    <Input
                      id={`item-price-${row.key}`}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={row.unitPrice}
                      onChange={(e) =>
                        updateRow(row.key, { unitPrice: e.target.value })
                      }
                      disabled={submitting}
                    />
                  </div>
                  <div className="col-span-2 md:col-span-3 flex items-center justify-between gap-2 h-10">
                    <span className="text-sm font-medium whitespace-nowrap md:ml-auto">
                      {formatKes(lineTotal(row))}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                      aria-label={`Remove item ${index + 1}`}
                      onClick={() =>
                        setRows((r) => r.filter((x) => x.key !== row.key))
                      }
                      disabled={submitting || rows.length === 1}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <Input
                  aria-label={`Item ${index + 1} details`}
                  placeholder="Item details (optional), printed under the product name"
                  value={row.description}
                  onChange={(e) =>
                    updateRow(row.key, { description: e.target.value })
                  }
                  disabled={submitting}
                />
              </div>
            ))}
            <div className="flex items-center justify-between pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRows((r) => [...r, emptyRow()])}
                disabled={submitting}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Item
              </Button>
              <p className="text-lg font-semibold">
                Total: {formatKes(grandTotal)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Terms and Conditions</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <Select<PreviousTerms>
                  aria-label="Use previous terms"
                  instanceId="quotation-previous-terms"
                  options={previousTerms ?? []}
                  isLoading={previousTerms === null}
                  noOptionsMessage={() =>
                    termsLoadFailed
                      ? "Could not load previous terms. Close this form and try again."
                      : "No previous terms yet. Terms you save will appear here."
                  }
                  // Always empty: picking copies the terms into the editor
                  value={null}
                  onChange={(previous) => {
                    if (previous) termsEditor.current?.setValue(previous.terms);
                  }}
                  getOptionValue={(previous) => previous.id}
                  getOptionLabel={(previous) =>
                    `${previous.quotationNumber} ${previous.companyName} ${richTextToPlain(previous.terms)}`
                  }
                  formatOptionLabel={(previous) => (
                    <div>
                      <div className="text-sm font-medium">
                        {previous.quotationNumber} · {previous.companyName} ·{" "}
                        {formatDocumentDate(previous.quotationDate)}
                      </div>
                      <div className="truncate text-xs text-gray-500">
                        {richTextToPlain(previous.terms)}
                      </div>
                    </div>
                  )}
                  placeholder="Use terms from a previous quotation..."
                  isDisabled={submitting}
                  menuPlacement="auto"
                  styles={selectStyles}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => termsEditor.current?.setValue("")}
                disabled={submitting || !terms}
              >
                Start Afresh
              </Button>
            </div>
            <RichTextEditor
              ref={termsEditor}
              label="Terms and Conditions"
              initialValue={quotation?.terms ?? ""}
              onChange={setTerms}
              disabled={submitting}
            />
            <p className="text-xs text-muted-foreground">
              The description and terms print on the PDF as formatted here. You
              can paste from Word, and drag the bottom corner to make a box
              taller.
            </p>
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
              Save Quotation
            </Button>
          </DialogFooter>
        </form>

        {addingLead && (
          <PotentialClientDialog
            onClose={() => setAddingLead(false)}
            onSaved={(lead) => {
              setLeads((current) => [lead, ...current]);
              setRecipient(leadOption(lead));
              setAddingLead(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
