import api from "../api";
import { downloadFile } from "../utils/salesDocuments";
import type {
  ClientEmail,
  ClientEmailResult,
  PaginatedResponse,
  PaginationOptions,
  Quotation,
  QuotationStatus,
  SignedFilter,
} from "../types";

export type QuotationData = {
  /** Exactly one of these two; leave both out on edit to keep the recipient */
  potentialClientId?: string;
  clientId?: string;
  quotationDate: string;
  validUntil: string | null;
  description: string;
  terms: string;
  items: {
    productId: string;
    description: string;
    quantity: number;
    unitPrice: string;
  }[];
};

export type PreviousTerms = {
  id: string;
  quotationNumber: string;
  quotationDate: string;
  companyName: string;
  terms: string;
};

export const quotationService = {
  /** Terms used on recent quotations, newest first, without repeats */
  async getPreviousTerms(): Promise<PreviousTerms[]> {
    return (await api.get("/quotations/previous-terms")).data;
  },
  async getAll({
    status,
    ...params
  }: PaginationOptions & {
    status?: QuotationStatus | SignedFilter;
  }): Promise<PaginatedResponse<Quotation>> {
    const filter =
      status === "SIGNED"
        ? { signed: "yes" }
        : status === "UNSIGNED"
          ? { signed: "no" }
          : { status };
    return (await api.get("/quotations", { params: { ...params, ...filter } })).data;
  },
  async create(data: QuotationData): Promise<Quotation> {
    return (await api.post("/quotations", data)).data;
  },
  async update(id: string, data: QuotationData): Promise<Quotation> {
    return (await api.patch(`/quotations/${id}`, data)).data;
  },
  async setStatus(id: string, status: QuotationStatus): Promise<Quotation> {
    return (await api.post(`/quotations/${id}/status`, { status })).data;
  },
  async delete(id: string): Promise<void> {
    await api.delete(`/quotations/${id}`);
  },
  async convertToSale(
    id: string
  ): Promise<{ sale: { id: string; saleNumber: string }; clientCreated: boolean }> {
    return (await api.post(`/quotations/${id}/convert-to-sale`)).data;
  },
  /** Emails the PDF from the company mailbox */
  async email(
    id: string,
    data: ClientEmail
  ): Promise<ClientEmailResult> {
    // Mail servers can be slow; giving up early invites sending it twice
    return (await api.post(`/quotations/${id}/email`, data, { timeout: 90000 })).data;
  },
  downloadPdf(quotation: Quotation): Promise<void> {
    return downloadFile(
      `/quotations/${quotation.id}/pdf`,
      `${quotation.quotationNumber}.pdf`
    );
  },
};
