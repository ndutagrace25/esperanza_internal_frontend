"use client";

import { useState } from "react";
import { DirectorsOnly, ListPage } from "@/components/shared/ListPage";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PotentialClientDialog } from "@/components/potential-clients/PotentialClientDialog";
import { QuotationDialog } from "@/components/quotations/QuotationDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/lib/hooks";
import { usePaginatedList } from "@/lib/hooks/usePaginatedList";
import { potentialClientService } from "@/lib/services/potentialClientService";
import { formatDocumentDate, getErrorMessage } from "@/lib/utils/salesDocuments";
import { showSuccessAlert } from "@/lib/swal";
import type { PotentialClient, PotentialClientStatus } from "@/lib/types";
import {
  Archive,
  ArchiveRestore,
  Edit,
  FileSignature,
  MoreVertical,
  UserCheck,
} from "lucide-react";

const FILTERS: { label: string; value: PotentialClientStatus | "" }[] = [
  { label: "Active", value: "ACTIVE" },
  { label: "Converted", value: "CONVERTED" },
  { label: "Archived", value: "ARCHIVED" },
];

const STATUS_BADGES: Record<PotentialClientStatus, [string, string]> = {
  ACTIVE: ["Active", "text-blue-600 border-blue-300"],
  CONVERTED: ["Converted", "text-emerald-600 border-emerald-300"],
  ARCHIVED: ["Archived", "text-slate-500 border-slate-300"],
};

type OpenDialog =
  | { type: "create" }
  | { type: "edit" | "quote" | "convert" | "archive"; lead: PotentialClient };

export default function PotentialClientsPage() {
  const { employee } = useAppSelector((state) => state.auth);
  const isDirector = employee?.role?.name === "DIRECTOR";
  const list = usePaginatedList<PotentialClient, PotentialClientStatus>(
    potentialClientService.getAll,
    { enabled: isDirector, initialStatus: "ACTIVE" }
  );
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  if (!isDirector) return <DirectorsOnly />;

  const close = () => setDialog(null);
  const done = (title: string, text?: string) => {
    close();
    void list.reload();
    void showSuccessAlert({ title, text });
  };

  const restore = async (lead: PotentialClient) => {
    try {
      await potentialClientService.restore(lead.id);
      void list.reload();
    } catch (err) {
      list.setError(getErrorMessage(err, "Failed to restore"));
    }
  };

  return (
    <ListPage
      title="Potential Clients"
      subtitle="Businesses you are quoting. Convert them once they come on board."
      addLabel="Add Potential Client"
      onAdd={() => setDialog({ type: "create" })}
      searchPlaceholder="Search by company, contact, email or phone..."
      filters={FILTERS}
      list={list}
      emptyMessage="No potential clients here yet."
      dialogs={
        <>
          {(dialog?.type === "create" || dialog?.type === "edit") && (
            <PotentialClientDialog
              potentialClient={dialog.type === "edit" ? dialog.lead : undefined}
              onClose={close}
              onSaved={(lead) => done(`${lead.companyName} saved`)}
            />
          )}
          {dialog?.type === "quote" && (
            <QuotationDialog
              forPotentialClient={dialog.lead}
              onClose={close}
              onSaved={(q) =>
                done(
                  `Quotation ${q.quotationNumber} saved`,
                  "You can download it from the Quotations page."
                )
              }
            />
          )}
          {dialog?.type === "convert" && (
            <ConfirmDialog
              title={`Convert ${dialog.lead.companyName} to a client?`}
              description="They move to the Clients list with their details, and their quotations move with them. This cannot be undone."
              confirmLabel="Convert to Client"
              onClose={close}
              onConfirm={async () => {
                await potentialClientService.convert(dialog.lead.id);
                done(
                  `${dialog.lead.companyName} is now a client`,
                  "You will find them on the Clients page."
                );
              }}
            />
          )}
          {dialog?.type === "archive" && (
            <ConfirmDialog
              title={`Archive ${dialog.lead.companyName}?`}
              description="Use this when the opportunity went nowhere. Their quotations are kept and you can restore them later."
              confirmLabel="Archive"
              destructive
              onClose={close}
              onConfirm={async () => {
                await potentialClientService.archive(dialog.lead.id);
                close();
                void list.reload();
              }}
            />
          )}
        </>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Company</TableHead>
            <TableHead className="hidden md:table-cell">Contact</TableHead>
            <TableHead className="hidden lg:table-cell">Town</TableHead>
            <TableHead className="text-right">Quotations</TableHead>
            <TableHead className="hidden sm:table-cell">Added</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-[50px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.rows.map((lead) => {
            const [label, style] = STATUS_BADGES[lead.status];
            return (
              <TableRow key={lead.id}>
                <TableCell>
                  <div className="font-medium">{lead.companyName}</div>
                  {lead.contactPerson && (
                    <div className="text-xs text-muted-foreground">
                      {lead.contactPerson}
                    </div>
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell text-sm">
                  <div>{lead.phone || "—"}</div>
                  <div className="text-xs text-muted-foreground">
                    {lead.email}
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell text-sm">
                  {lead.city || "—"}
                </TableCell>
                <TableCell className="text-right">
                  {lead._count.quotations}
                </TableCell>
                <TableCell className="hidden sm:table-cell text-sm whitespace-nowrap">
                  {formatDocumentDate(lead.createdAt)}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={style}>
                    {label}
                  </Badge>
                </TableCell>
                <TableCell>
                  {lead.status !== "CONVERTED" && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          aria-label={`Actions for ${lead.companyName}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-white">
                        {lead.status === "ACTIVE" ? (
                          <>
                            <DropdownMenuItem
                              onClick={() => setDialog({ type: "quote", lead })}
                            >
                              <FileSignature className="mr-2 h-4 w-4" />
                              Create Quotation
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                setDialog({ type: "convert", lead })
                              }
                            >
                              <UserCheck className="mr-2 h-4 w-4" />
                              Convert to Client
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setDialog({ type: "edit", lead })}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                setDialog({ type: "archive", lead })
                              }
                              className="text-destructive"
                            >
                              <Archive className="mr-2 h-4 w-4" />
                              Archive
                            </DropdownMenuItem>
                          </>
                        ) : (
                          <DropdownMenuItem onClick={() => restore(lead)}>
                            <ArchiveRestore className="mr-2 h-4 w-4" />
                            Restore
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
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
