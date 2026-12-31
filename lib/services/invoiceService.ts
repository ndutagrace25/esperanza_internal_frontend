import api from "../api";
import { downloadFile } from "../utils/salesDocuments";
import type {
  ClientEmail,
  ClientEmailResult,
  Invoice,
  InvoiceStatus,
  PaginatedResponse,
  PaginationOptions,
  SignedFilter,
} from "../types";

export type CreateInvoiceData = {
  saleId: string;
  invoiceDate: string;
  dueDate: string | null;
  description: string;
  notes: string;
};

export const invoiceService = {
  async getAll({
    status,
    ...params
  }: PaginationOptions & {
    status?: InvoiceStatus | SignedFilter;
  }): Promise<PaginatedResponse<Invoice>> {
    const filter =
      status === "SIGNED"
        ? { signed: "yes" }
        : status === "UNSIGNED"
          ? { signed: "no" }
          : { status };
    return (await api.get("/invoices", { params: { ...params, ...filter } })).data;
  },
  async create(data: CreateInvoiceData): Promise<Invoice> {
    return (await api.post("/invoices", data)).data;
  },
  async void(id: string, reason: string): Promise<Invoice> {
    return (await api.post(`/invoices/${id}/void`, { reason })).data;
  },
  /** Emails the PDF from the company mailbox */
  async email(
    id: string,
    data: ClientEmail
  ): Promise<ClientEmailResult> {
    // Mail servers can be slow; giving up early invites sending it twice
    return (await api.post(`/invoices/${id}/email`, data, { timeout: 90000 })).data;
  },
  downloadPdf(invoice: { id: string; invoiceNumber: string }): Promise<void> {
    return downloadFile(
      `/invoices/${invoice.id}/pdf`,
      `${invoice.invoiceNumber}.pdf`
    );
  },
};
