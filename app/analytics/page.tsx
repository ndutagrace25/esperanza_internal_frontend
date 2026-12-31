"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  analyticsService,
  type AnalyticsReport,
  type CommissionEntry,
} from "@/lib/services/analyticsService";
import {
  simaxisRevenueService,
  type SimaxisByDay,
} from "@/lib/services/simaxisRevenueService";
import { cn } from "@/lib/utils";
import {
  formatDocumentDate,
  getErrorMessage,
} from "@/lib/utils/salesDocuments";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

type TabKey = "clients" | "expenses" | "revenue" | "cheques" | "commissions";
type View = "month" | "quarter" | "year";

type Metric = {
  key: string;
  label: string;
  kind: "count" | "money" | "signed";
};

/** Dates are YYYY-MM-DD, so they compare correctly as text */
type Dated = { year: number; date: string };
type DateRange = { from: string; to: string };

/** One day of data for a tab: the value of each metric */
type DayRecord = {
  year: number;
  month: number;
  date: string;
  values: Record<string, number>;
};

type TabConfig = {
  label: string;
  description: string;
  /** The first metric is the headline: it gets the cards and the bars */
  metrics: Metric[];
  records: DayRecord[];
};

const TABS: { key: TabKey; label: string }[] = [
  { key: "clients", label: "Clients" },
  { key: "expenses", label: "Expenses" },
  { key: "revenue", label: "Revenue" },
  { key: "cheques", label: "Cheque Leaves" },
  { key: "commissions", label: "Commissions" },
];

const VIEWS: { key: View; label: string }[] = [
  { key: "month", label: "By month" },
  { key: "quarter", label: "By quarter" },
  { key: "year", label: "By year" },
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatValue(value: number, kind: Metric["kind"]): string {
  if (kind === "signed") {
    return `${value > 0 ? "+" : ""}${value.toLocaleString("en-KE")}`;
  }
  if (kind === "count") return value.toLocaleString("en-KE");
  return `KES ${value.toLocaleString("en-KE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

const QUICK_RANGES = [7, 30, 90];

const pad = (n: number) => String(n).padStart(2, "0");

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

type Today = { year: number; month: number; date: string };

/** Today in Nairobi, where the business is (month is 1-12) */
function nairobiToday(): Today {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  const [year, month, day] = [part("year"), part("month"), part("day")];
  return { year, month, date: `${year}-${pad(month)}-${pad(day)}` };
}

function sumRecords(
  records: DayRecord[],
  metrics: Metric[],
  include: (r: DayRecord) => boolean
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const m of metrics) totals[m.key] = 0;
  for (const r of records) {
    if (!include(r)) continue;
    for (const m of metrics) totals[m.key] += r.values[m.key] ?? 0;
  }
  return totals;
}

function buildTabs(
  report: AnalyticsReport,
  simaxis: SimaxisByDay | null
): Record<TabKey, TabConfig> {
  // Expenses come per category; add the categories up for each day
  const expenseDays = new Map<string, DayRecord>();
  for (const e of report.expenses) {
    const rec = expenseDays.get(e.date) ?? {
      year: e.year,
      month: e.month,
      date: e.date,
      values: { amount: 0, paid: 0, count: 0 },
    };
    rec.values.amount += Number(e.amount);
    rec.values.paid += Number(e.paid);
    rec.values.count += e.count;
    expenseDays.set(e.date, rec);
  }

  // New clients and clients who left are separate lists; join them by day
  const clientDays = new Map<string, DayRecord>();
  const clientRec = ({ year, month, date }: Omit<DayRecord, "values">) => {
    const rec = clientDays.get(date) ?? {
      year,
      month,
      date,
      values: { count: 0, left: 0, net: 0 },
    };
    clientDays.set(date, rec);
    return rec;
  };
  for (const c of report.clients) {
    const rec = clientRec(c);
    rec.values.count += c.count;
    rec.values.net += c.count;
  }
  for (const c of report.clientsLeft) {
    const rec = clientRec(c);
    rec.values.left += c.count;
    rec.values.net -= c.count;
  }

  // Money received and sales made are separate lists; join them by day
  const revenueDays = new Map<string, DayRecord>();
  const revenueRec = ({ year, month, date }: Omit<DayRecord, "values">) => {
    const rec = revenueDays.get(date) ?? {
      year,
      month,
      date,
      values: {
        total: 0,
        collected: 0,
        payments: 0,
        sales: 0,
        simaxisEarned: 0,
        simaxisPaid: 0,
      },
    };
    revenueDays.set(date, rec);
    return rec;
  };
  for (const r of report.revenueCollected) {
    const rec = revenueRec(r);
    rec.values.collected += Number(r.amount);
    rec.values.total += Number(r.amount);
    rec.values.payments += r.count;
  }
  for (const s of report.salesMade) {
    revenueRec(s).values.sales += Number(s.amount);
  }
  for (const d of simaxis?.days ?? []) {
    const rec = revenueRec({
      year: Number(d.date.slice(0, 4)),
      month: Number(d.date.slice(5, 7)),
      date: d.date,
    });
    rec.values.simaxisEarned += d.earned;
    rec.values.simaxisPaid += d.paid;
    rec.values.total += d.paid;
  }

  return {
    clients: {
      label: "Clients",
      description:
        "New clients added (archived clients not counted). A client has left when their sale was cancelled and they have no other active sale; they are counted in the month it was cancelled.",
      metrics: [
        { key: "count", label: "New clients", kind: "count" },
        { key: "left", label: "Clients left", kind: "count" },
        { key: "net", label: "Net change", kind: "signed" },
      ],
      records: [...clientDays.values()],
    },
    expenses: {
      label: "Expenses",
      description:
        "Approved expenses (including part-paid and paid), by the date of the expense. Pending, rejected and cancelled expenses are not counted.",
      metrics: [
        { key: "amount", label: "Total expenses", kind: "money" },
        { key: "paid", label: "Paid so far", kind: "money" },
        { key: "count", label: "Number of expenses", kind: "count" },
      ],
      records: [...expenseDays.values()],
    },
    revenue: {
      label: "Revenue",
      description:
        "Total revenue is money that has come in: what clients paid plus what Simaxis paid us, by payment date. Simaxis earnings not yet paid are not in the total. Sales made is the full value of sales, by sale date (drafts and cancelled sales left out).",
      // Without Simaxis the total is incomplete: say so, and show no Simaxis zeros
      metrics: [
        {
          key: "total",
          label: simaxis ? "Total revenue" : "Total revenue (without Simaxis)",
          kind: "money",
        },
        { key: "collected", label: "Received from clients", kind: "money" },
        ...(simaxis
          ? ([
              { key: "simaxisPaid", label: "Simaxis paid us", kind: "money" },
              { key: "simaxisEarned", label: "Simaxis earned", kind: "money" },
            ] satisfies Metric[])
          : []),
        { key: "sales", label: "Sales made", kind: "money" },
        { key: "payments", label: "Client payments", kind: "count" },
      ],
      records: [...revenueDays.values()],
    },
    cheques: {
      label: "Cheque Leaves",
      description:
        "Cheques written, by cheque date. Cancelled leaves are counted but their amounts are not included. Unused leaves are left out.",
      metrics: [
        { key: "issuedAmount", label: "Amount issued", kind: "money" },
        { key: "issuedCount", label: "Cheques issued", kind: "count" },
        { key: "cancelledCount", label: "Cancelled leaves", kind: "count" },
      ],
      records: report.chequeLeaves.map((c) => ({
        year: c.year,
        month: c.month,
        date: c.date,
        values: {
          issuedAmount: Number(c.issuedAmount),
          issuedCount: c.issuedCount,
          cancelledCount: c.cancelledCount,
        },
      })),
    },
    commissions: {
      label: "Commissions",
      description:
        "Commissions given out: payouts recorded on sales by payment date, plus older commissions that were entered as a sales item (by sale date) or as an expense (by expense date). Commission still owed is not included.",
      metrics: [
        { key: "total", label: "Total given out", kind: "money" },
        { key: "PAYOUT", label: "Paid on sales", kind: "money" },
        { key: "SALE_ITEM", label: "Entered as sales items", kind: "money" },
        { key: "EXPENSE", label: "Entered as expenses", kind: "money" },
      ],
      records: report.commissions.map((c) => ({
        year: c.year,
        month: c.month,
        date: c.date,
        values: { total: Number(c.amount), [c.source]: Number(c.amount) },
      })),
    },
  };
}

type Row = { label: string; values: Record<string, number> };

function buildRows(
  tab: TabConfig,
  view: View,
  year: number,
  years: number[],
  today: Today
): Row[] {
  const { records, metrics } = tab;
  if (view === "year") {
    return years.map((y) => ({
      label: String(y),
      values: sumRecords(records, metrics, (r) => r.year === y),
    }));
  }
  // Months/quarters still to come this year are left off
  const lastMonth = year === today.year ? today.month : 12;
  if (view === "quarter") {
    const lastQuarter = Math.ceil(lastMonth / 3);
    return Array.from({ length: lastQuarter }, (_, i) => {
      const q = i + 1;
      return {
        label: `Q${q} (${MONTHS[(q - 1) * 3].slice(0, 3)} – ${MONTHS[q * 3 - 1].slice(0, 3)})`,
        values: sumRecords(
          records,
          metrics,
          (r) => r.year === year && Math.ceil(r.month / 3) === q
        ),
      };
    });
  }
  return Array.from({ length: lastMonth }, (_, i) => ({
    label: MONTHS[i],
    values: sumRecords(
      records,
      metrics,
      (r) => r.year === year && r.month === i + 1
    ),
  }));
}

/** Months, quarters or years covering `shown`, counting only days in `range` */
function buildRangeRows(
  tab: TabConfig,
  view: View,
  range: DateRange,
  shown: DateRange
): Row[] {
  const size = view === "year" ? 12 : view === "quarter" ? 3 : 1;
  const monthIndex = (date: string) =>
    Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
  const monthStart = (index: number) =>
    `${Math.floor(index / 12)}-${pad((index % 12) + 1)}-01`;

  const rows: Row[] = [];
  const first = Math.floor(monthIndex(shown.from) / size) * size;
  for (let i = first; shown.from <= shown.to && i <= monthIndex(shown.to); i += size) {
    const start = monthStart(i);
    const end = addDays(monthStart(i + size), -1);
    const from = start > range.from ? start : range.from;
    const to = end < range.to ? end : range.to;
    const year = Math.floor(i / 12);
    const name =
      view === "year"
        ? String(year)
        : view === "quarter"
          ? `Q${(i % 12) / 3 + 1} ${year}`
          : `${MONTHS[i % 12]} ${year}`;
    // The range can start or end part-way through a period: say which days count
    const isPart = from !== start || to !== end;
    rows.push({
      label: isPart
        ? `${name} (${formatDocumentDate(from)} – ${formatDocumentDate(to)})`
        : name,
      values: sumRecords(
        tab.records,
        tab.metrics,
        (r) => r.date >= from && r.date <= to
      ),
    });
  }
  return rows;
}

export default function AnalyticsPage() {
  const { employee } = useAppSelector((state) => state.auth);
  const isDirector = employee?.role?.name === "DIRECTOR";
  const today = useMemo(() => nairobiToday(), []);

  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [simaxis, setSimaxis] = useState<SimaxisByDay | null>(null);
  const [simaxisError, setSimaxisError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tabKey, setTabKey] = useState<TabKey>("clients");
  const [view, setView] = useState<View>("month");
  const [year, setYear] = useState(today.year);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    if (!isDirector) return;
    analyticsService
      .getReport()
      .then(setReport)
      .catch(() => setError("Failed to load analytics"))
      .finally(() => setIsLoading(false));
  }, [isDirector]);

  // Loaded on its own: Simaxis being slow or down must not hold up the rest
  const loadSimaxis = useCallback(() => {
    simaxisRevenueService
      .getByDay()
      .then(setSimaxis)
      .catch((err) =>
        setSimaxisError(getErrorMessage(err, "Could not load Simaxis revenue."))
      );
  }, []);
  useEffect(() => {
    if (isDirector) loadSimaxis();
  }, [isDirector, loadSimaxis]);

  const tabs = useMemo(
    () => (report ? buildTabs(report, simaxis) : null),
    [report, simaxis]
  );

  // From the earliest record to today (or later, e.g. post-dated cheques)
  const extent = useMemo((): DateRange => {
    const dates = [today.date];
    if (!report) return { from: today.date, to: today.date };
    for (const list of [
      report.clients,
      report.clientsLeft,
      report.expenses,
      report.revenueCollected,
      report.salesMade,
      report.chequeLeaves,
      report.commissions,
      simaxis?.days ?? [],
    ]) {
      for (const row of list) if (row.date) dates.push(row.date);
    }
    dates.sort();
    return { from: dates[0], to: dates[dates.length - 1] };
  }, [report, simaxis, today.date]);

  // Every year with records up to this year, newest first
  const years = useMemo(() => {
    const first = Number(extent.from.slice(0, 4));
    const last = Number(extent.to.slice(0, 4));
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
  }, [extent]);

  if (!isDirector) {
    return (
      <DashboardLayout>
        <div className="p-12 text-center border rounded-lg bg-card">
          <p className="text-muted-foreground">
            Only directors can view business analytics.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  const tab = tabs?.[tabKey];
  const headline = tab?.metrics[0];

  // Either date can be left empty: from the first record, or up to the last one
  const rangeInvalid = Boolean(from && to && from > to);
  const range: DateRange | null =
    (from || to) && !rangeInvalid
      ? { from: from || extent.from, to: to || extent.to }
      : null;
  const inPeriod = (r: Dated) =>
    range
      ? r.date >= range.from && r.date <= range.to
      : view === "year" || r.year === year;
  const rangeName = !range
    ? ""
    : !to
      ? `from ${formatDocumentDate(from)}`
      : !from
        ? `up to ${formatDocumentDate(to)}`
        : `${formatDocumentDate(from)} – ${formatDocumentDate(to)}`;
  const periodTitle = range
    ? `(${rangeName})`
    : view === "year"
      ? "(all time)"
      : `in ${year}`;

  const rows = !tab
    ? []
    : range
      ? buildRangeRows(tab, view, range, {
          // No empty rows for years before the first or after the last record
          from: range.from > extent.from ? range.from : extent.from,
          to: range.to < extent.to ? range.to : extent.to,
        })
      : buildRows(tab, view, year, years, today);
  const maxHeadline = headline
    ? Math.max(0, ...rows.map((r) => r.values[headline.key] ?? 0))
    : 0;
  const rowTotals =
    tab && rows.length > 0
      ? Object.fromEntries(
          tab.metrics.map((m) => [
            m.key,
            rows.reduce((sum, r) => sum + (r.values[m.key] ?? 0), 0),
          ])
        )
      : null;

  const prevMonth =
    today.month === 1
      ? { year: today.year - 1, month: 12 }
      : { year: today.year, month: today.month - 1 };
  const allTimeCard = tab && {
    title: "All time",
    sub: "Since records began",
    totals: sumRecords(tab.records, tab.metrics, () => true),
  };
  const cards = !tab || !allTimeCard
    ? []
    : range
      ? [
          {
            title: "Selected dates",
            sub: rangeName,
            totals: sumRecords(tab.records, tab.metrics, inPeriod),
          },
          allTimeCard,
        ]
      : [
        {
          title: "This month",
          sub: `${MONTHS[today.month - 1]} ${today.year}`,
          totals: sumRecords(
            tab.records,
            tab.metrics,
            (r) => r.year === today.year && r.month === today.month
          ),
        },
        {
          title: "Last month",
          sub: `${MONTHS[prevMonth.month - 1]} ${prevMonth.year}`,
          totals: sumRecords(
            tab.records,
            tab.metrics,
            (r) => r.year === prevMonth.year && r.month === prevMonth.month
          ),
        },
        {
          title: "This year",
          sub: String(today.year),
          totals: sumRecords(
            tab.records,
            tab.metrics,
            (r) => r.year === today.year
          ),
        },
        allTimeCard,
      ];

  const yearIndex = years.indexOf(year);
  const periodName = view === "year" ? "Year" : view === "quarter" ? "Quarter" : "Month";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold mb-2">Business Analytics</h1>
          <p className="text-muted-foreground">
            Clients, expenses, revenue, cheque leaves and commissions at a glance.
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-medium text-red-500">
              {error}
            </AlertDescription>
          </Alert>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b pb-3">
          {TABS.map((t) => (
            <Button
              key={t.key}
              variant={tabKey === t.key ? "default" : "outline"}
              onClick={() => setTabKey(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        {isLoading || !tab || !headline ? (
          !error && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{tab.description}</p>

            {/* Date range filter */}
            <div className="rounded-lg border bg-card p-4 space-y-2">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <Label htmlFor="analytics-from">From</Label>
                  <Input
                    id="analytics-from"
                    type="date"
                    value={from}
                    max={to || undefined}
                    onChange={(e) => setFrom(e.target.value)}
                    className="mt-1 w-40"
                  />
                </div>
                <div>
                  <Label htmlFor="analytics-to">To</Label>
                  <Input
                    id="analytics-to"
                    type="date"
                    value={to}
                    min={from || undefined}
                    onChange={(e) => setTo(e.target.value)}
                    className="mt-1 w-40"
                  />
                </div>
                {QUICK_RANGES.map((days) => (
                  <Button
                    key={days}
                    variant="outline"
                    onClick={() => {
                      setFrom(addDays(today.date, 1 - days));
                      setTo(today.date);
                    }}
                  >
                    Last {days} days
                  </Button>
                ))}
                {(from || to) && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setFrom("");
                      setTo("");
                    }}
                  >
                    Clear dates
                  </Button>
                )}
              </div>
              {rangeInvalid && (
                <p role="alert" className="text-sm font-medium text-red-500">
                  The From date must be before the To date.
                </p>
              )}
            </div>

            {/* Headline cards */}
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              {cards.map((c) => (
                <Card key={c.title}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {c.title}
                      <span className="block text-xs font-normal">{c.sub}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xl sm:text-2xl font-bold">
                      {formatValue(c.totals[headline.key] ?? 0, headline.kind)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {headline.label}
                    </p>
                    {tab.metrics.slice(1).map((m) => (
                      <p key={m.key} className="text-xs text-muted-foreground mt-1">
                        {m.label}:{" "}
                        <span className="font-medium text-foreground">
                          {formatValue(c.totals[m.key] ?? 0, m.kind)}
                        </span>
                      </p>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>

            {tabKey === "revenue" && (
              <SimaxisBalance
                simaxis={simaxis}
                error={simaxisError}
                onRetry={() => {
                  setSimaxisError(null);
                  loadSimaxis();
                }}
              />
            )}

            {/* Period controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex gap-2">
                {VIEWS.map((v) => (
                  <Button
                    key={v.key}
                    size="sm"
                    variant={view === v.key ? "default" : "outline"}
                    onClick={() => setView(v.key)}
                  >
                    {v.label}
                  </Button>
                ))}
              </div>
              {view !== "year" && !range && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setYear(years[yearIndex + 1])}
                    disabled={yearIndex >= years.length - 1}
                    aria-label="Previous year"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="w-16 text-center font-semibold">{year}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setYear(years[yearIndex - 1])}
                    disabled={yearIndex <= 0}
                    aria-label="Next year"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            {/* Breakdown table with bars on the headline figure */}
            <div className="border rounded-lg bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{periodName}</TableHead>
                      <TableHead className="min-w-[220px]">
                        {headline.label}
                      </TableHead>
                      {tab.metrics.slice(1).map((m) => (
                        <TableHead key={m.key} className="text-right">
                          {m.label}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={tab.metrics.length + 1}
                          className="py-8 text-center text-muted-foreground"
                        >
                          No records for these dates.
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((r) => {
                      const value = r.values[headline.key] ?? 0;
                      const pct = maxHeadline > 0 ? (value / maxHeadline) * 100 : 0;
                      return (
                        <TableRow key={r.label}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {r.label}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-3 rounded bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded bg-primary"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span
                                className={cn(
                                  "w-32 text-right whitespace-nowrap tabular-nums",
                                  value === 0 && "text-muted-foreground"
                                )}
                              >
                                {formatValue(value, headline.kind)}
                              </span>
                            </div>
                          </TableCell>
                          {tab.metrics.slice(1).map((m) => (
                            <TableCell
                              key={m.key}
                              className="text-right whitespace-nowrap tabular-nums"
                            >
                              {formatValue(r.values[m.key] ?? 0, m.kind)}
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                  {rowTotals && (
                    <TableFooter>
                      <TableRow className="font-semibold">
                        <TableCell>
                          {range
                            ? "Total for selected dates"
                            : view === "year"
                              ? "All years"
                              : `Total ${year}`}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatValue(rowTotals[headline.key], headline.kind)}
                        </TableCell>
                        {tab.metrics.slice(1).map((m) => (
                          <TableCell
                            key={m.key}
                            className="text-right whitespace-nowrap tabular-nums"
                          >
                            {formatValue(rowTotals[m.key], m.kind)}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableFooter>
                  )}
                </Table>
              </div>
            </div>

            {tabKey === "expenses" && report && (
              <ExpenseCategories
                expenses={report.expenses.filter(inPeriod)}
                periodTitle={periodTitle}
              />
            )}

            {tabKey === "commissions" && report && (
              <CommissionList
                entries={report.commissions.filter(inPeriod)}
                periodTitle={periodTitle}
              />
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

/** What Simaxis owes us today, whatever dates are selected */
function SimaxisBalance({
  simaxis,
  error,
  onRetry,
}: {
  simaxis: SimaxisByDay | null;
  error: string | null;
  onRetry: () => void;
}) {
  const pending = simaxis?.summary.pending_balance ?? 0;
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">Simaxis revenue to date</CardTitle>
          <Link
            href="/simaxis-revenue"
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            View details
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm font-medium text-red-500">
              {error}
            </p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : !simaxis ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading Simaxis figures. This can take up to a minute.
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: "Total earned", amount: simaxis.summary.total_earned },
                { label: "Paid to us", amount: simaxis.summary.total_paid },
                {
                  label: pending < 0 ? "Paid in advance" : "Pending (not paid)",
                  amount: Math.abs(pending),
                  highlight: pending > 0,
                },
              ].map((item) => (
                <div key={item.label}>
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                  <p
                    className={cn(
                      "text-xl font-bold tabular-nums",
                      item.highlight && "text-amber-700"
                    )}
                  >
                    {formatValue(item.amount, "money")}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Since {formatDocumentDate(simaxis.summary.earning_since)}. These
              totals don&apos;t change with the dates you select. Record Simaxis
              payments in Simaxis only: entering them here as sales too would
              count them twice.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** Where the money went: expenses by category */
function ExpenseCategories({
  expenses,
  periodTitle,
}: {
  expenses: AnalyticsReport["expenses"];
  periodTitle: string;
}) {
  const totals = new Map<string, number>();
  for (const e of expenses) {
    totals.set(e.category, (totals.get(e.category) ?? 0) + Number(e.amount));
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const grand = rows.reduce((sum, [, v]) => sum + v, 0);
  const max = rows[0]?.[1] ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          Where the money went {periodTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No expenses for this period.
          </p>
        ) : (
          rows.map(([category, amount]) => (
            <div key={category} className="space-y-1">
              <div className="flex justify-between gap-4 text-sm">
                <span className="font-medium">{category}</span>
                <span className="tabular-nums whitespace-nowrap">
                  {formatValue(amount, "money")}{" "}
                  <span className="text-muted-foreground">
                    ({grand > 0 ? Math.round((amount / grand) * 100) : 0}%)
                  </span>
                </span>
              </div>
              <div className="h-2 rounded bg-muted overflow-hidden">
                <div
                  className="h-full rounded bg-primary"
                  style={{ width: `${max > 0 ? (amount / max) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

const COMMISSION_SOURCES: Record<CommissionEntry["source"], string> = {
  PAYOUT: "Paid on sale",
  SALE_ITEM: "Sales item",
  EXPENSE: "Expense",
};

/** Every commission behind the totals */
function CommissionList({
  entries,
  periodTitle,
}: {
  entries: CommissionEntry[];
  periodTitle: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          Commissions given out {periodTitle}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No commissions for this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Sale / expense</TableHead>
                  <TableHead>Sales person / client</TableHead>
                  <TableHead>Entered as</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((c, i) => (
                  <TableRow key={i}>
                    <TableCell className="whitespace-nowrap">{c.date}</TableCell>
                    <TableCell>{c.reference}</TableCell>
                    <TableCell>{c.name ?? "-"}</TableCell>
                    <TableCell>{COMMISSION_SOURCES[c.source]}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatValue(Number(c.amount), "money")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
