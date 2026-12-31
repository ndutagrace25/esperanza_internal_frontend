"use client";

import { useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { clientDomainService } from "@/lib/services/clientDomainService";
import { getErrorMessage } from "@/lib/utils/salesDocuments";
import type { ClientDomain } from "@/lib/types";

interface DomainSmsDialogProps {
  domain: ClientDomain;
  onClose: () => void;
  onSent: (mobile: string) => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function DomainSmsDialog({
  domain,
  onClose,
  onSent,
}: DomainSmsDialogProps) {
  const [mobile, setMobile] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [placeholder, setPlaceholder] = useState("");
  /** The amount as it is written in the message now */
  const [shownAmount, setShownAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    clientDomainService
      .getClientSms(domain.id)
      .then((draft) => {
        if (!active) return;
        setMobile(draft.mobile);
        setMessage(draft.message);
        setPlaceholder(draft.amountPlaceholder);
        setShownAmount(draft.amountPlaceholder);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, "Failed to load the message"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [domain.id]);

  /** Update only the amount in the message, keeping any other edits */
  const changeAmount = (value: string) => {
    setAmount(value);
    const number = Number(value);
    const next =
      number > 0
        ? number.toLocaleString("en-KE", { maximumFractionDigits: 2 })
        : placeholder;
    setMessage((text) => text.replace(`KES ${shownAmount}`, `KES ${next}`));
    setShownAmount(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobile.trim()) return setError("Enter the client's phone number");
    if (!(Number(amount) > 0)) {
      return setError("Enter the amount the client needs to pay");
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await clientDomainService.sendClientSms(domain.id, {
        mobile,
        amount: Number(amount),
        message,
      });
      onSent(result.mobile);
    } catch (err) {
      setError(getErrorMessage(err, "The SMS could not be sent"));
      setSubmitting(false);
    }
  };

  const disabled = loading || submitting;

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>Renewal SMS for {domain.domainName}</DialogTitle>
          <DialogDescription>
            Ask {domain.client.companyName} to pay for the renewal. Nothing is
            sent until you click Send SMS.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="min-w-0 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="domain-sms-amount">Amount to pay (KES) *</Label>
              <Input
                id="domain-sms-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="e.g. 2500"
                value={amount}
                onChange={(e) => changeAmount(e.target.value)}
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="domain-sms-mobile">Client&apos;s phone *</Label>
              <Input
                id="domain-sms-mobile"
                type="tel"
                placeholder="0712345678"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                disabled={disabled}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="domain-sms-message">Message *</Label>
            <Textarea
              id="domain-sms-message"
              rows={8}
              maxLength={480}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={disabled}
            />
            <p className="text-xs text-muted-foreground">
              {message.length} of 480 characters. The amount is filled in as you
              type it above. Longer messages use more SMS credit.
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
            <Button type="submit" disabled={disabled}>
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Send SMS
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
