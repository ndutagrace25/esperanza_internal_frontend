"use client";

import { useState } from "react";
import { DirectorsOnly, ListPage } from "@/components/shared/ListPage";
import { ClientDomainDialog } from "@/components/client-domains/ClientDomainDialog";
import { DomainSmsDialog } from "@/components/client-domains/DomainSmsDialog";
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
import { useAppSelector } from "@/lib/hooks";
import { usePaginatedList } from "@/lib/hooks/usePaginatedList";
import { clientDomainService } from "@/lib/services/clientDomainService";
import { formatDocumentDate, formatKes } from "@/lib/utils/salesDocuments";
import { showSuccessAlert } from "@/lib/swal";
import type { ClientDomain, ClientDomainStatus } from "@/lib/types";
import { Download, Edit, Loader2, MessageSquare } from "lucide-react";

const FILTERS: { label: string; value: ClientDomainStatus | "" }[] = [
  { label: "All", value: "" },
  { label: "Due in 14 days", value: "DUE" },
  { label: "Overdue", value: "EXPIRED" },
];

function dueBadge(daysLeft: number): [label: string, style: string] {
  const days = Math.abs(daysLeft);
  const count = `${days} ${days === 1 ? "day" : "days"}`;
  if (daysLeft < 0) {
    return [`Overdue by ${count}`, "bg-red-50 text-red-700 border-red-300"];
  }
  if (daysLeft <= 14) {
    return [
      days === 0 ? "Due today" : `${count} left`,
      "bg-amber-100 text-amber-800 border-amber-400",
    ];
  }
  return [`${count} left`, "text-emerald-700 border-emerald-300"];
}

export default function ClientDomainsPage() {
  const { employee } = useAppSelector((state) => state.auth);
  const isDirector = employee?.role?.name === "DIRECTOR";
  const list = usePaginatedList<ClientDomain, ClientDomainStatus>(
    clientDomainService.getAll,
    { enabled: isDirector },
  );
  /** "new", or the domain being edited */
  const [editing, setEditing] = useState<"new" | ClientDomain | null>(null);
  const [toSms, setToSms] = useState<ClientDomain | null>(null);
  const [downloading, setDownloading] = useState<"pdf" | "csv" | null>(null);

  if (!isDirector) return <DirectorsOnly />;

  const download = async (format: "pdf" | "csv") => {
    setDownloading(format);
    list.setError(null);
    try {
      const search = list.searchInput.trim();
      await clientDomainService.download(format, {
        ...(search && { search }),
        ...(list.status && { status: list.status }),
      });
    } catch {
      list.setError("Failed to download the list. Please try again.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <ListPage
      title="Clients Domains"
      subtitle="Domains to renew for clients, soonest first."
      addLabel="Add Domain"
      onAdd={() => setEditing("new")}
      actions={(["pdf", "csv"] as const).map((format) => (
        <Button
          key={format}
          variant="outline"
          onClick={() => download(format)}
          disabled={downloading !== null || list.rows.length === 0}
        >
          {downloading === format ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          {format.toUpperCase()}
        </Button>
      ))}
      searchPlaceholder="Search by client or domain..."
      filters={FILTERS}
      list={list}
      emptyMessage="No domains here yet."
      dialogs={
        <>
          {editing && (
            <ClientDomainDialog
              domain={editing === "new" ? undefined : editing}
              onClose={() => setEditing(null)}
              onSaved={(domain) => {
                setEditing(null);
                void list.reload();
                void showSuccessAlert({ title: `${domain.domainName} saved` });
              }}
            />
          )}
          {toSms && (
            <DomainSmsDialog
              domain={toSms}
              onClose={() => setToSms(null)}
              onSent={(mobile) => {
                setToSms(null);
                void list.reload();
                void showSuccessAlert({
                  title: "SMS sent",
                  text: `${toSms.client.companyName} (${mobile}) was asked to renew ${toSms.domainName}.`,
                });
              }}
            />
          )}
        </>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Client</TableHead>
            <TableHead>Domain Name</TableHead>
            <TableHead>Renewal Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.rows.map((domain) => {
            const [label, style] = dueBadge(domain.daysLeft);
            return (
              <TableRow key={domain.id}>
                <TableCell className="font-medium">
                  {domain.client.companyName}
                </TableCell>
                <TableCell>{domain.domainName}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDocumentDate(domain.renewalDate)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={`whitespace-nowrap ${style}`}
                  >
                    {label}
                  </Badge>
                  {domain.lastClientSmsAt && (
                    <div className="mt-1 whitespace-nowrap text-xs text-muted-foreground">
                      Client SMS{" "}
                      {new Date(domain.lastClientSmsAt).toLocaleDateString(
                        "en-GB",
                        { day: "numeric", month: "short", year: "numeric" },
                      )}
                      {domain.lastClientSmsAmount &&
                        `, ${formatKes(domain.lastClientSmsAmount)}`}
                    </div>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    title="Send renewal SMS to client"
                    aria-label={`Send SMS about ${domain.domainName}`}
                    onClick={() => setToSms(domain)}
                  >
                    <MessageSquare className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    title="Edit"
                    aria-label={`Edit ${domain.domainName}`}
                    onClick={() => setEditing(domain)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </ListPage>
  );
}
