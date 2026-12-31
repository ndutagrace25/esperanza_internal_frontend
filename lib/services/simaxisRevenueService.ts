import api from "../api";

export type SimaxisSummary = {
  share_percent: number;
  /** YYYY-MM-DD */
  earning_since: string;
  total_earned: number;
  total_paid: number;
  /** Earned minus paid to date; negative if paid in advance */
  pending_balance: number;
  as_of: string;
};

export type SimaxisEarnings = {
  total_earned: number;
  /** YYYY-MM or YYYY-MM-DD, in Nairobi time; periods without sales are left out */
  earnings: { period: string; earned: number }[];
};

export type SimaxisPayment = {
  id: string;
  /** YYYY-MM-DD */
  payment_date: string;
  amount: number;
  payment_mode: string;
  reference: string | null;
  status: "paid" | "voided";
  voided_at: string | null;
};

export type SimaxisPayments = {
  payments: SimaxisPayment[];
  total: number;
  page: number;
  limit: number;
};

// Simaxis can take a while to answer if its server was asleep
const config = { timeout: 30000 };

// Director-only: our share of Simaxis revenue
export const simaxisRevenueService = {
  getSummary: async () =>
    (await api.get<SimaxisSummary>("/simaxis-revenue/summary", config)).data,

  getEarnings: async (params: {
    group: "daily" | "monthly";
    from: string;
    to: string;
  }) =>
    (
      await api.get<SimaxisEarnings>("/simaxis-revenue/earnings", {
        ...config,
        params,
      })
    ).data,

  getPayments: async (params: { page: number; limit: number }) =>
    (
      await api.get<SimaxisPayments>("/simaxis-revenue/payments", {
        ...config,
        params,
      })
    ).data,
};
