"use client";

import { useState } from "react";
import Select from "react-select";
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
import { Loader2 } from "lucide-react";
import { useClients } from "@/lib/hooks/useClients";
import { clientDomainService } from "@/lib/services/clientDomainService";
import { getErrorMessage } from "@/lib/utils/salesDocuments";
import type { ClientDomain } from "@/lib/types";

interface ClientDomainDialogProps {
  /** When set, the dialog edits this one; otherwise it adds a new one */
  domain?: ClientDomain;
  onClose: () => void;
  onSaved: (domain: ClientDomain) => void;
}

/** Mount it to open it, unmount it (onClose) to close it. */
export function ClientDomainDialog({
  domain,
  onClose,
  onSaved,
}: ClientDomainDialogProps) {
  const { clients, isLoading, error: clientsError } = useClients();
  const [clientId, setClientId] = useState(domain?.clientId ?? "");
  const [domainName, setDomainName] = useState(domain?.domainName ?? "");
  const [renewalDate, setRenewalDate] = useState(
    domain?.renewalDate.slice(0, 10) ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = clients.map((c) => ({ value: c.id, label: c.companyName }));
  // The current client may be archived, or not loaded yet
  if (domain && !options.some((o) => o.value === domain.clientId)) {
    options.unshift({
      value: domain.clientId,
      label: domain.client.companyName,
    });
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return setError("Select a client");
    if (!domainName.trim()) return setError("Domain name is required");
    if (!renewalDate) return setError("Renewal date is required");
    setSubmitting(true);
    setError(null);
    try {
      const data = { clientId, domainName, renewalDate };
      onSaved(
        domain
          ? await clientDomainService.update(domain.id, data)
          : await clientDomainService.create(data)
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save the domain"));
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>{domain ? "Edit Domain" : "Add Domain"}</DialogTitle>
          <DialogDescription>
            Directors get an SMS from 14 days before the renewal date. After
            renewing, change the date to the next one.
          </DialogDescription>
        </DialogHeader>
        {(error || clientsError) && (
          <Alert variant="destructive">
            <AlertDescription className="font-medium text-red-500">
              {error || clientsError}
            </AlertDescription>
          </Alert>
        )}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="domain-client">Client *</Label>
            <Select
              inputId="domain-client"
              instanceId="domain-client"
              options={options}
              value={options.find((o) => o.value === clientId) ?? null}
              onChange={(option) => setClientId(option?.value ?? "")}
              placeholder="Select a client"
              isLoading={isLoading}
              isDisabled={submitting}
              maxMenuHeight={200}
              styles={{ menu: (base) => ({ ...base, zIndex: 50 }) }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="domain-name">Domain Name *</Label>
            <Input
              id="domain-name"
              placeholder="example.co.ke"
              autoCapitalize="none"
              value={domainName}
              onChange={(e) => setDomainName(e.target.value)}
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="domain-renewal">Renewal Date *</Label>
            <Input
              id="domain-renewal"
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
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
