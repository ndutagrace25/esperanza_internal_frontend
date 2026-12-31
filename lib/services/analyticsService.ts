import api from "../api";

/** One row per day that has data; months are 1-12, in Nairobi time */
export type DayCount = {
  year: number;
  month: number;
  /** YYYY-MM-DD, in Nairobi time */
  date: string;
  count: number;
};

export type DayAmount = {
  year: number;
  month: number;
  /** YYYY-MM-DD, in Nairobi time */
  date: string;
  count: number;
  amount: string;
};

export type ExpenseDay = {
  year: number;
  month: number;
  /** YYYY-MM-DD, in Nairobi time */
  date: string;
  category: string;
  count: number;
  amount: string;
  paid: string;
};

export type ChequeDay = {
  year: number;
  month: number;
  /** YYYY-MM-DD, in Nairobi time */
  date: string;
  issuedCount: number;
  issuedAmount: string;
  cancelledCount: number;
};

/** One commission given out, and where it was recorded */
export type CommissionEntry = {
  year: number;
  month: number;
  /** YYYY-MM-DD, in Nairobi time */
  date: string;
  /** PAYOUT = commission payment on a sale; SALE_ITEM / EXPENSE = older ways of entering it */
  source: "PAYOUT" | "SALE_ITEM" | "EXPENSE";
  /** Sale number, or the expense's description */
  reference: string;
  /** Sales person for payouts, client for sale items */
  name: string | null;
  amount: string;
};

export type AnalyticsReport = {
  /** New clients, by the date they were added (archived clients left out) */
  clients: DayCount[];
  /** Clients whose sale was cancelled and who have no other live sale, by cancellation month */
  clientsLeft: DayCount[];
  /** Approved expenses (incl. partly paid and paid), by expense date */
  expenses: ExpenseDay[];
  /** Money received: paid installments, by payment date */
  revenueCollected: DayAmount[];
  /** Value of sales made (not draft or cancelled), by sale date */
  salesMade: DayAmount[];
  /** Cheque leaves, by cheque date */
  chequeLeaves: ChequeDay[];
  /** Commissions given out, newest first */
  commissions: CommissionEntry[];
};

// Director-only business analytics
export async function getAnalyticsReport(): Promise<AnalyticsReport> {
  const response = await api.get<AnalyticsReport>("/analytics");
  return response.data;
}

export const analyticsService = {
  getReport: getAnalyticsReport,
};
