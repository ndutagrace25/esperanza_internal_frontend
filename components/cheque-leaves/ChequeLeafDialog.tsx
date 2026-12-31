"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Loader2 } from "lucide-react";
import {
  chequeLeafService,
  formatChequeNumber,
} from "@/lib/services/chequeLeafService";
import type { ChequeLeaf } from "@/lib/types";
import { Alert, AlertDescription } from "@/components/ui/alert";

type FormValues = {
  payee: string;
  amount: string;
  description: string;
  chequeDate: string;
  recordAsUnused: boolean;
  recordAsCancelled: boolean;
  cancelledReason: string;
};

interface ChequeLeafDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (chequeLeaf: ChequeLeaf) => void;
  /** When set, the dialog edits this leaf (or fills in an unused one); otherwise it records a new one. */
  chequeLeaf?: ChequeLeaf | null;
}

function todayIsoDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in err) {
    const data = (err as { response?: { data?: { error?: string } } }).response
      ?.data;
    if (data?.error) return data.error;
  }
  return fallback;
}

export function ChequeLeafDialog({
  open,
  onOpenChange,
  onSuccess,
  chequeLeaf,
}: ChequeLeafDialogProps) {
  const isEdit = !!chequeLeaf;
  const isFillingIn = chequeLeaf?.status === "UNUSED";
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextNumber, setNextNumber] = useState<number | null>(null);

  const form = useForm<FormValues>({
    defaultValues: {
      payee: "",
      amount: "",
      description: "",
      chequeDate: todayIsoDate(),
      recordAsUnused: false,
      recordAsCancelled: false,
      cancelledReason: "",
    },
  });
  const recordAsCancelled = form.watch("recordAsCancelled");
  const recordAsUnused = form.watch("recordAsUnused");

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (chequeLeaf && chequeLeaf.status !== "UNUSED") {
      form.reset({
        payee: chequeLeaf.payee ?? "",
        amount: String(Number(chequeLeaf.amount)),
        description: chequeLeaf.description ?? "",
        chequeDate: chequeLeaf.chequeDate.slice(0, 10),
        recordAsUnused: false,
        recordAsCancelled: false,
        cancelledReason: "",
      });
    } else {
      form.reset({
        payee: "",
        amount: "",
        description: "",
        chequeDate: todayIsoDate(),
        recordAsUnused: false,
        recordAsCancelled: false,
        cancelledReason: "",
      });
      if (chequeLeaf) return;
      setNextNumber(null);
      chequeLeafService
        .getNextNumber()
        .then(setNextNumber)
        .catch(() => setNextNumber(null));
    }
  }, [open, chequeLeaf, form]);

  const onSubmit = async (values: FormValues) => {
    setIsLoading(true);
    setError(null);
    const data = {
      payee: values.payee.trim(),
      amount: Number(values.amount),
      description: values.description.trim() || null,
      chequeDate: values.chequeDate,
    };
    try {
      const saved = chequeLeaf
        ? await chequeLeafService.update(chequeLeaf.id, data)
        : await chequeLeafService.create(
            values.recordAsUnused
              ? { status: "UNUSED" }
              : values.recordAsCancelled
                ? {
                    ...data,
                    status: "CANCELLED",
                    cancelledReason: values.cancelledReason.trim(),
                  }
                : data,
          );
      onSuccess(saved);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isEdit
            ? "Failed to update cheque leaf"
            : "Failed to record cheque leaf",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const displayNumber = chequeLeaf
    ? formatChequeNumber(chequeLeaf.chequeNumber)
    : nextNumber !== null
      ? formatChequeNumber(nextNumber)
      : "…";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle>
            {isFillingIn
              ? "Use Cheque Leaf"
              : isEdit
                ? "Edit Cheque Leaf"
                : "Record Cheque Leaf"}
          </DialogTitle>
          <DialogDescription>
            {isFillingIn
              ? "Enter who the cheque is for and the amount. It then moves from unused to issued."
              : isEdit
                ? "Update the payee, amount, description or date. The cheque number cannot change."
                : "The cheque number is assigned automatically in sequence."}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-medium text-red-500">
              {error}
            </AlertDescription>
          </Alert>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Read-only, not a form field: the server assigns the number */}
              <div className="space-y-2">
                <Label htmlFor="cheque-number">Cheque No.</Label>
                <Input
                  id="cheque-number"
                  value={displayNumber}
                  readOnly
                  disabled
                  className="h-11 font-mono"
                />
              </div>
              {!recordAsUnused && (
                <FormField
                  control={form.control}
                  name="chequeDate"
                  rules={{ required: "Date is required" }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cheque Date *</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          disabled={isLoading}
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {!isEdit && (
              <FormField
                control={form.control}
                name="recordAsUnused"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-3 space-y-0 rounded-md border p-3">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                        disabled={isLoading}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>This leaf is unused</FormLabel>
                      <p className="text-sm text-muted-foreground">
                        For a blank leaf that was skipped. You can fill it in
                        later, when it is used.
                      </p>
                    </div>
                  </FormItem>
                )}
              />
            )}

            {!recordAsUnused && (
              <>
                <FormField
                  control={form.control}
                  name="payee"
                  rules={{
                    validate: (value) =>
                      value.trim() !== "" || "Payee is required",
                  }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pay (Person / Company) *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Name on the cheque"
                          disabled={isLoading}
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="amount"
                  rules={{
                    validate: (value, values) => {
                      if (value.trim() === "" || isNaN(Number(value))) {
                        return "Amount is required";
                      }
                      if (values.recordAsCancelled) {
                        return (
                          Number(value) >= 0 || "Amount cannot be negative"
                        );
                      }
                      return (
                        Number(value) > 0 || "Amount must be greater than 0"
                      );
                    },
                    deps: ["recordAsCancelled"],
                  }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount (KES) *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          disabled={isLoading}
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="What the payment is for"
                          disabled={isLoading}
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {!isEdit && (
                  <FormField
                    control={form.control}
                    name="recordAsCancelled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start gap-3 space-y-0 rounded-md border p-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(checked) =>
                              field.onChange(checked === true)
                            }
                            disabled={isLoading}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>Record as cancelled</FormLabel>
                          <p className="text-sm text-muted-foreground">
                            For a spoiled or voided leaf. The amount can be 0.
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />
                )}

                {!isEdit && recordAsCancelled && (
                  <FormField
                    control={form.control}
                    name="cancelledReason"
                    rules={{
                      validate: (value) =>
                        value.trim() !== "" ||
                        "Enter a reason, e.g. spoiled, voided or stopped",
                    }}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cancellation Reason *</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="e.g. spoiled, voided or stopped"
                            disabled={isLoading}
                            rows={2}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </>
            )}

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : isFillingIn ? (
                  "Save as Issued"
                ) : isEdit ? (
                  "Save Changes"
                ) : recordAsUnused ? (
                  "Record Unused Leaf"
                ) : recordAsCancelled ? (
                  "Record Cancelled Leaf"
                ) : (
                  "Record Cheque"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
