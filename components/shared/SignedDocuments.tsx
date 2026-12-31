"use client";

import { useState } from "react";
import { FileCheck2, Loader2, Upload } from "lucide-react";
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
import {
  MAX_SIGNED_FILE_MB,
  openSignedDocument,
  SIGNED_FILE_TYPES,
} from "@/lib/services/signedDocumentService";
import { formatDocumentDate, getErrorMessage } from "@/lib/utils/salesDocuments";
import type { SignedDocument } from "@/lib/types";

interface SignedUploadDialogProps {
  title: string;
  description: string;
  uploadLabel: string;
  onUpload: (file: File) => Promise<void>;
  /** When given, offers going ahead without a file */
  withoutFile?: { label: string; action: () => Promise<void> };
  onClose: () => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function SignedUploadDialog({
  title,
  description,
  uploadLabel,
  onUpload,
  withoutFile,
  onClose,
}: SignedUploadDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"upload" | "skip" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "upload" | "skip", action: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err, "Something went wrong. Please try again."));
      setBusy(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Choose the signed file first");
      return;
    }
    void run("upload", () => onUpload(file));
  };

  const choose = (chosen: File | null) => {
    setError(null);
    setFile(null);
    if (!chosen) return;
    if (!SIGNED_FILE_TYPES.includes(chosen.type)) {
      setError("The file must be a PDF, JPG or PNG");
    } else if (chosen.size > MAX_SIGNED_FILE_MB * 1024 * 1024) {
      setError(`The file is larger than ${MAX_SIGNED_FILE_MB} MB`);
    } else {
      setFile(chosen);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-xl bg-white sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="signed-file">Signed copy</Label>
            <Input
              id="signed-file"
              type="file"
              accept={SIGNED_FILE_TYPES.join(",")}
              onChange={(e) => choose(e.target.files?.[0] ?? null)}
              disabled={busy !== null}
              className="h-auto cursor-pointer py-2"
            />
            <p className="text-xs text-muted-foreground">
              A scan or a clear photo: PDF, JPG or PNG, up to{" "}
              {MAX_SIGNED_FILE_MB} MB.
            </p>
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
            {withoutFile && (
              <Button
                type="button"
                variant="outline"
                onClick={() => run("skip", withoutFile.action)}
                disabled={busy !== null}
              >
                {busy === "skip" && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {withoutFile.label}
              </Button>
            )}
            <Button type="submit" disabled={busy !== null}>
              {busy === "upload" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {uploadLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The signed copy that counts, if there is one */
export const currentSigned = (documents: SignedDocument[]) =>
  documents.find((d) => d.supersededAt === null);

/** "Signed" button that opens the current copy, and links to earlier versions. */
export function SignedCopies({
  documents,
  documentNumber,
  onError,
}: {
  documents: SignedDocument[];
  documentNumber: string;
  onError: (message: string) => void;
}) {
  const current = currentSigned(documents);
  const earlier = documents.filter((d) => d.supersededAt !== null);
  const open = (id: string) =>
    openSignedDocument(id).catch((err) =>
      onError(getErrorMessage(err, "Failed to open the signed copy"))
    );

  return (
    <>
      {current && (
        <button
          type="button"
          onClick={() => open(current.id)}
          title="Open the signed copy"
          aria-label={`Open signed copy of ${documentNumber}`}
          className="mt-1 flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Signed
        </button>
      )}
      {earlier.map((d) => (
        <button
          key={d.id}
          type="button"
          onClick={() => open(d.id)}
          title="Signed before the latest changes, or replaced by a newer copy"
          className="mt-1 block whitespace-nowrap text-xs text-muted-foreground hover:underline"
        >
          Earlier version, {formatDocumentDate(d.createdAt)}
        </button>
      ))}
    </>
  );
}
