import api from "../api";
import type {
  ClientDomain,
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
