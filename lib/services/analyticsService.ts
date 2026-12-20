import api from "../api";

/** One row per (year, month) that has data; months are 1-12, in Nairobi time */
export type MonthCount = { year: number; month: number; count: number };

export type MonthAmount = {
  year: number;
  month: number;
  count: number;
  amount: string;
};

export type ExpenseMonth = {
  year: number;
  month: number;
  category: string;
  count: number;
  amount: string;
  paid: string;
};

export type ChequeMonth = {
  year: number;
  month: number;
  issuedCount: number;
  issuedAmount: string;
  cancelledCount: number;
};

export type AnalyticsReport = {
  /** New clients, by the date they were added (archived clients left out) */
  clients: MonthCount[];
  /** Clients whose sale was cancelled and who have no other live sale, by cancellation month */
  clientsLeft: MonthCount[];
  /** Approved expenses (incl. partly paid and paid), by expense date */
  expenses: ExpenseMonth[];
  /** Money received: paid installments, by payment date */
  revenueCollected: MonthAmount[];
  /** Value of sales made (not draft or cancelled), by sale date */
  salesMade: MonthAmount[];
  /** Cheque leaves, by cheque date */
  chequeLeaves: ChequeMonth[];
};

// Director-only business analytics
export async function getAnalyticsReport(): Promise<AnalyticsReport> {
  const response = await api.get<AnalyticsReport>("/analytics");
  return response.data;
}

export const analyticsService = {
  getReport: getAnalyticsReport,
};
