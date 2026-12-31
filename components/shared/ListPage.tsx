"use client";

import type { ReactNode } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ChevronLeft, ChevronRight, Loader2, Plus, Search } from "lucide-react";
import type { usePaginatedList } from "@/lib/hooks/usePaginatedList";

interface ListPageProps<T, S extends string> {
  title: string;
  subtitle: string;
  addLabel: string;
  onAdd: () => void;
  /** More buttons beside the add button */
  actions?: ReactNode;
  searchPlaceholder: string;
  filters: { label: string; value: S | "" }[];
  list: ReturnType<typeof usePaginatedList<T, S>>;
  emptyMessage: string;
  /** The table */
  children: ReactNode;
  /** Dialogs, rendered whatever the table state */
  dialogs?: ReactNode;
}

/** Header, search, status filter and paging around a table. */
export function ListPage<T, S extends string>({
  title,
  subtitle,
  addLabel,
  onAdd,
  actions,
  searchPlaceholder,
  filters,
  list,
  emptyMessage,
  children,
  dialogs,
}: ListPageProps<T, S>) {
  const { pagination } = list;
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">{title}</h1>
            <p className="text-muted-foreground">{subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {actions}
            <Button onClick={onAdd} className="flex-1 sm:flex-none">
              <Plus className="mr-2 h-4 w-4" />
              {addLabel}
            </Button>
          </div>
        </div>

        {list.error && (
          <Alert variant="destructive">
            <AlertDescription className="font-medium text-red-500">
              {list.error}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={list.searchInput}
              onChange={(e) => list.setSearchInput(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {filters.map((f) => (
              <Button
                key={f.label}
                variant={list.status === f.value ? "default" : "outline"}
                onClick={() => list.setStatus(f.value)}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>

        {list.isFirstLoad ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : list.rows.length === 0 ? (
          <div className="p-12 text-center border rounded-lg bg-card">
            <p className="text-muted-foreground">
              {list.searchInput
                ? "Nothing matches your search."
                : emptyMessage}
            </p>
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden bg-card">
            {children}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => list.setPage(list.page - 1)}
                disabled={list.page <= 1 || list.isLoading}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => list.setPage(list.page + 1)}
                disabled={
                  list.page >= pagination.totalPages || list.isLoading
                }
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
        {dialogs}
      </div>
    </DashboardLayout>
  );
}

export function DirectorsOnly() {
  return (
    <DashboardLayout>
      <div className="p-12 text-center border rounded-lg bg-card">
        <p className="text-muted-foreground">
          Only directors can view this page.
        </p>
      </div>
    </DashboardLayout>
  );
}
