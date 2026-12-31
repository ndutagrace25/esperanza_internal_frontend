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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import {
  potentialClientService,
  type PotentialClientData,
} from "@/lib/services/potentialClientService";
import { getErrorMessage } from "@/lib/utils/salesDocuments";
import type { PotentialClient } from "@/lib/types";

const FIELDS: {
  name: Exclude<keyof PotentialClientData, "notes">;
  label: string;
  type?: string;
  placeholder?: string;
}[] = [
  { name: "companyName", label: "Company Name *" },
  { name: "contactPerson", label: "Contact Person" },
  { name: "phone", label: "Phone", type: "tel", placeholder: "0712 345 678" },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "Address" },
  { name: "city", label: "City / Town" },
  { name: "taxId", label: "KRA PIN" },
];

interface PotentialClientDialogProps {
  /** When set, the dialog edits this one; otherwise it adds a new one */
  potentialClient?: PotentialClient;
  onClose: () => void;
  onSaved: (potentialClient: PotentialClient) => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function PotentialClientDialog({
  potentialClient,
  onClose,
  onSaved,
}: PotentialClientDialogProps) {
  const [values, setValues] = useState<PotentialClientData>({
    companyName: potentialClient?.companyName ?? "",
    contactPerson: potentialClient?.contactPerson ?? "",
    email: potentialClient?.email ?? "",
    phone: potentialClient?.phone ?? "",
    address: potentialClient?.address ?? "",
    city: potentialClient?.city ?? "",
    taxId: potentialClient?.taxId ?? "",
    notes: potentialClient?.notes ?? "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (name: keyof PotentialClientData, value: string) =>
    setValues((current) => ({ ...current, [name]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // This dialog can sit inside the quotation dialog; don't submit that too
    e.stopPropagation();
    if (!values.companyName.trim()) {
      setError("Company name is required");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      onSaved(
        potentialClient
          ? await potentialClientService.update(potentialClient.id, values)
          : await potentialClientService.create(values)
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save the potential client"));
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>
            {potentialClient ? "Edit Potential Client" : "Add Potential Client"}
          </DialogTitle>
          <DialogDescription>
            These details appear on their quotations and carry over when they
            become a client.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-medium text-red-500">
              {error}
            </AlertDescription>
          </Alert>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FIELDS.map((field) => (
              <div key={field.name} className="space-y-2">
                <Label htmlFor={`lead-${field.name}`}>{field.label}</Label>
                <Input
                  id={`lead-${field.name}`}
                  type={field.type ?? "text"}
                  placeholder={field.placeholder}
                  value={values[field.name]}
                  onChange={(e) => set(field.name, e.target.value)}
                  disabled={submitting}
                />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="lead-notes">Notes (internal)</Label>
            <Textarea
              id="lead-notes"
              rows={3}
              value={values.notes}
              onChange={(e) => set("notes", e.target.value)}
              disabled={submitting}
            />
          </div>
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
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
