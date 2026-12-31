import api from "../api";
import type {
  ClientDomain,
  ClientDomainSmsDraft,
  ClientDomainStatus,
  PaginatedResponse,
  PaginationOptions,
} from "../types";
import { downloadFile } from "../utils/salesDocuments";

export type ClientDomainData = {
  clientId: string;
  domainName: string;
  /** YYYY-MM-DD */
  renewalDate: string;
};

export const clientDomainService = {
  /** Soonest to expire first */
  async getAll(
    params: PaginationOptions & { status?: ClientDomainStatus }
  ): Promise<PaginatedResponse<ClientDomain>> {
    return (await api.get("/client-domains", { params })).data;
  },
  async create(data: ClientDomainData): Promise<ClientDomain> {
    return (await api.post("/client-domains", data)).data;
  },
  async update(id: string, data: ClientDomainData): Promise<ClientDomain> {
    return (await api.patch(`/client-domains/${id}`, data)).data;
  },
  async getClientSms(id: string): Promise<ClientDomainSmsDraft> {
    return (await api.get(`/client-domains/${id}/client-sms`)).data;
  },
  async sendClientSms(
    id: string,
    data: { mobile: string; amount: number; message: string }
  ): Promise<{ mobile: string }> {
    return (
      await api.post(`/client-domains/${id}/client-sms`, data, {
        // Giving up early could make a sent SMS look like it failed
        timeout: 60000,
      })
    ).data;
  },
  /** Every domain matching the search and filter, not only the page shown */
  download(
    format: "pdf" | "csv",
    params: { search?: string; status?: ClientDomainStatus }
  ): Promise<void> {
    return downloadFile(
      `/client-domains/export/${format}`,
      `clients-domains.${format}`,
      params
    );
  },
};
