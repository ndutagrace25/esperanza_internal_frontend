"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DirectorsOnly } from "@/components/shared/ListPage";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppSelector } from "@/lib/hooks";
import { simaxisRevenueService } from "@/lib/services/simaxisRevenueService";
import { cn } from "@/lib/utils";
import {
  formatDocumentDate,
  formatKes,
  getErrorMessage,
} from "@/lib/utils/salesDocuments";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw } from "lucide-react";

const PAGE_SIZE = 10;
const FIRST_YEAR = 2025;

const pad = (n: number) => String(n).padStart(2, "0");

/** Today in Nairobi as YYYY-MM-DD */
const nairobiToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

const lastDayOfMonth = (month: string) => {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
};

const monthName = (month: string, withYear = false) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    ...(withYear && { year: "numeric" }),
    timeZone: "UTC",
  });

/** Loads data again whenever `load` changes or reload() is called. */
function useLoad<T>(load: () => Promise<T>, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    load: () => Promise<T>;
    attempt: number;
    data: T | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    load()
      .then((data) => ({ data, error: null }))
      .catch((err) => ({
        data: null,
        error: getErrorMessage(err, "Failed to load Simaxis revenue"),
      }))
      .then((outcome) => {
        // Ignore a slow answer to an earlier request
        if (current) setResult({ load, attempt, ...outcome });
      });
    return () => {
      current = false;
    };
  }, [load, attempt, enabled]);

  const isCurrent = result?.load === load && result.attempt === attempt;
  return {
    data: isCurrent ? result.data : null,
    error: isCurrent ? result.error : null,
    isLoading: !isCurrent,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
  };
}

function LoadState({ error }: { error: string | null }) {
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="font-medium text-red-500">
          {error}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <div className="flex items-center justify-center py-12 border rounded-lg bg-card">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default function SimaxisRevenuePage() {
  const { employee } = useAppSelector((state) => state.auth);
  const isDirector = employee?.role?.name === "DIRECTOR";

  const [today] = useState(nairobiToday);
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  /** YYYY-MM while looking at one month day by day */
  const [month, setMonth] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const loadEarnings = useCallback(() => {
    const from = month ? `${month}-01` : `${year}-01-01`;
    const end = month ? `${month}-${lastDayOfMonth(month)}` : `${year}-12-31`;
    return simaxisRevenueService.getEarnings({
      group: month ? "daily" : "monthly",
      from,
      to: end < today ? end : today,
    });
  }, [month, year, today]);
  const loadPayments = useCallback(
    () => simaxisRevenueService.getPayments({ page, limit: PAGE_SIZE }),
    [page]
  );

  const summary = useLoad(simaxisRevenueService.getSummary, isDirector);
  const earnings = useLoad(loadEarnings, isDirector);
  const payments = useLoad(loadPayments, isDirector);

  if (!isDirector) return <DirectorsOnly />;

  // Every month or day so far, including those without sales
  const prefix = month ?? String(year);
  const lastPeriod = today.startsWith(prefix)
    ? Number(month ? today.slice(8, 10) : today.slice(5, 7))
    : month
      ? lastDayOfMonth(month)
      : 12;
  const earnedBy = new Map(
    earnings.data?.earnings.map((e) => [e.period, e.earned])
  );
  const rows = Array.from({ length: lastPeriod }, (_, i) => {
    const period = `${prefix}-${pad(i + 1)}`;
    return { period, earned: earnedBy.get(period) ?? 0 };
  });
  const highest = Math.max(0, ...rows.map((r) => r.earned));

  const totalPages = payments.data
    ? Math.ceil(payments.data.total / PAGE_SIZE)
    : 0;
  const pending = summary.data?.pending_balance ?? 0;
  const isRefreshing =
    summary.isLoading || earnings.isLoading || payments.isLoading;

  const refresh = () => {
    summary.reload();
    earnings.reload();
    payments.reload();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">Simaxis Revenue</h1>
            <p className="text-muted-foreground">
              {summary.data
                ? `Our ${summary.data.share_percent}% share of Simaxis sales since ${formatDocumentDate(summary.data.earning_since)}, and what they have paid us.`
                : "Our share of Simaxis sales, and what they have paid us."}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={refresh}
            disabled={isRefreshing}
            className="w-full sm:w-auto"
          >
            <RefreshCw
              className={cn("mr-2 h-4 w-4", isRefreshing && "animate-spin")}
            />
            Refresh
          </Button>
        </div>

        {summary.data ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total earned", amount: summary.data.total_earned },
              { label: "Total paid to us", amount: summary.data.total_paid },
              {
                label: pending < 0 ? "Paid in advance" : "Pending payment",
                amount: Math.abs(pending),
                note: "To date, including this month",
              },
            ].map((card) => (
              <Card key={card.label}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold tabular-nums">
                    {formatKes(card.amount)}
                  </p>
                  {card.note && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {card.note}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <LoadState error={summary.error} />
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">
              {month ? `Earnings in ${monthName(month, true)}` : "Earnings"}
            </h2>
            {month ? (
              <Button variant="outline" onClick={() => setMonth(null)}>
                <ChevronLeft className="mr-2 h-4 w-4" />
                Back to {year}
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setYear(year - 1)}
                  disabled={year <= FIRST_YEAR}
                  aria-label="Previous year"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="w-16 text-center font-semibold">{year}</span>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setYear(year + 1)}
                  disabled={year >= currentYear}
                  aria-label="Next year"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          {earnings.data ? (
            <div className="border rounded-lg bg-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{month ? "Day" : "Month"}</TableHead>
                    <TableHead className="min-w-[220px]">Earned</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.period}>
                      <TableCell className="font-medium whitespace-nowrap">
                        {month ? (
                          formatDocumentDate(r.period)
                        ) : (
                          <button
                            type="button"
                            className="underline underline-offset-4 hover:text-primary"
                            onClick={() => setMonth(r.period)}
                            aria-label={`Show ${monthName(r.period, true)} by day`}
                          >
                            {monthName(r.period)}
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-3 rounded bg-muted overflow-hidden">
                            <div
                              className="h-full rounded bg-primary"
                              style={{
                                width: `${highest > 0 ? (Math.max(0, r.earned) / highest) * 100 : 0}%`,
                              }}
                            />
                          </div>
                          <span
                            className={cn(
                              "w-36 text-right whitespace-nowrap tabular-nums",
                              r.earned === 0 && "text-muted-foreground"
                            )}
                          >
                            {formatKes(r.earned)}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="font-semibold">
                    <TableCell>Total</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatKes(earnings.data.total_earned)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          ) : (
            <LoadState error={earnings.error} />
          )}
          <p className="text-xs text-muted-foreground">
            {!month && "Select a month to see it by day. "}
            Past figures can go down if Simaxis reverses a customer payment.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Payments received</h2>
          {!payments.data ? (
            <LoadState error={payments.error} />
          ) : payments.data.payments.length === 0 ? (
            <div className="p-12 text-center border rounded-lg bg-card">
              <p className="text-muted-foreground">No payments recorded yet.</p>
            </div>
          ) : (
            <div className="border rounded-lg bg-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.data.payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatDocumentDate(p.payment_date)}
                      </TableCell>
                      <TableCell>{p.payment_mode}</TableCell>
                      <TableCell>{p.reference || "-"}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {p.status === "voided" ? (
                          <>
                            <Badge variant="destructive">Voided</Badge>
                            {p.voided_at && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                {formatDocumentDate(p.voided_at.slice(0, 10))}
                              </span>
                            )}
                          </>
                        ) : (
                          <Badge variant="success">Paid</Badge>
                        )}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right whitespace-nowrap tabular-nums",
                          p.status === "voided" &&
                            "text-muted-foreground line-through"
                        )}
                      >
                        {formatKes(p.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {(totalPages > 1 || page > 1) && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {page}
                {totalPages > 0 && ` of ${totalPages}`}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1 || payments.isLoading}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages || payments.isLoading}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
