"use client";

import { useState } from "react";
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
import { Loader2, Send } from "lucide-react";
import { getErrorMessage } from "@/lib/utils/salesDocuments";
import type { ClientEmail, ClientEmailResult } from "@/lib/types";

const splitAddresses = (value: string) => value.split(/[\s,;]+/).filter(Boolean);

/** Text for the success message, naming anyone the email did not reach */
export function describeDelivery(
  email: ClientEmail,
  { rejected }: ClientEmailResult
): string {
  const refused = new Set(rejected.map((address) => address.toLowerCase()));
  const reached = [email.to, email.cc, email.bcc]
    .flatMap(splitAddresses)
    .filter((address) => !refused.has(address.toLowerCase()));
  return (
    `Emailed to ${[...new Set(reached)].join(", ")}.` +
    (rejected.length > 0 ? ` Not delivered to ${rejected.join(", ")}.` : "")
  );
}

interface EmailDocumentDialogProps {
  title: string;
  /** Attached to the email as <number>.pdf */
  documentNumber: string;
  defaultEmail: string;
  defaultMessage: string;
  onSend: (email: ClientEmail) => Promise<void>;
  /** When given, offers "Just Mark as Sent" for documents delivered another way */
  onMarkOnly?: () => Promise<void>;
  onClose: () => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function EmailDocumentDialog({
  title,
  documentNumber,
  defaultEmail,
  defaultMessage,
  onSend,
  onMarkOnly,
  onClose,
}: EmailDocumentDialogProps) {
  const [to, setTo] = useState(defaultEmail);
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCopies, setShowCopies] = useState(false);
  const [message, setMessage] = useState(defaultMessage);
  const [busy, setBusy] = useState<"send" | "mark" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "send" | "mark", action: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          kind === "send"
            ? "No reply from the server. The email may still have gone, so check the Sent folder before trying again."
            : "Something went wrong. Please try again."
        )
      );
      setBusy(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (splitAddresses(to).length === 0) {
      setError("Enter the client's email address");
      return;
    }
    const invalid = [to, cc, bcc]
      .flatMap(splitAddresses)
      .find((address) => !/^[^@]+@[^@]+\.[^@]+$/.test(address));
    if (invalid) {
      setError(`"${invalid}" is not a valid email address`);
      return;
    }
    if (!message.trim()) {
      setError("Enter a message");
      return;
    }
    void run("send", () => onSend({ to, cc, bcc, message }));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {documentNumber}.pdf is attached automatically.
            {onMarkOnly &&
              " If you already shared it another way, such as WhatsApp, just mark it as sent."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-to">To *</Label>
              {!showCopies && (
                <button
                  type="button"
                  className="text-sm text-blue-600 hover:underline"
                  onClick={() => setShowCopies(true)}
                  disabled={busy !== null}
                >
                  Add Cc / Bcc
                </button>
              )}
            </div>
            <Input
              id="email-to"
              type="text"
              inputMode="email"
              placeholder="client@example.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              disabled={busy !== null}
              aria-describedby="email-to-hint"
            />
            <p id="email-to-hint" className="text-xs text-gray-600">
              Sending to more than one person? Put a comma between the emails,
              for example: <strong>jane@example.com, peter@example.com</strong>
            </p>
          </div>
          {showCopies && (
            <>
              <div className="space-y-2">
                <Label htmlFor="email-cc">Cc (everyone can see these)</Label>
                <Input
                  id="email-cc"
                  type="text"
                  inputMode="email"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  disabled={busy !== null}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-bcc">Bcc (hidden from the others)</Label>
                <Input
                  id="email-bcc"
                  type="text"
                  inputMode="email"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                  disabled={busy !== null}
                />
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="email-message">Message *</Label>
            <Textarea
              id="email-message"
              rows={9}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={busy !== null}
            />
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="font-medium text-red-500">
                {error}
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={busy !== null}
            >
              Cancel
            </Button>
            {onMarkOnly && (
              <Button
                type="button"
                variant="outline"
                onClick={() => run("mark", onMarkOnly)}
                disabled={busy !== null}
              >
                {busy === "mark" && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Just Mark as Sent
              </Button>
            )}
            <Button type="submit" disabled={busy !== null}>
              {busy === "send" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Send Email
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
