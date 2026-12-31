import api from "../api";
import type {
  Client,
  PaginatedResponse,
  PaginationOptions,
  PotentialClient,
  PotentialClientStatus,
} from "../types";

export type PotentialClientData = {
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  taxId: string;
  notes: string;
};

export const potentialClientService = {
  async getAll(
    params: PaginationOptions & { status?: PotentialClientStatus }
  ): Promise<PaginatedResponse<PotentialClient>> {
    return (await api.get("/potential-clients", { params })).data;
  },
  async create(data: PotentialClientData): Promise<PotentialClient> {
    return (await api.post("/potential-clients", data)).data;
  },
  async update(
    id: string,
    data: PotentialClientData
  ): Promise<PotentialClient> {
    return (await api.patch(`/potential-clients/${id}`, data)).data;
  },
  async archive(id: string): Promise<PotentialClient> {
    return (await api.post(`/potential-clients/${id}/archive`)).data;
  },
  async restore(id: string): Promise<PotentialClient> {
    return (await api.post(`/potential-clients/${id}/restore`)).data;
  },
  /** Creates the real client and moves the quotations to it */
  async convert(id: string): Promise<Client> {
    return (await api.post(`/potential-clients/${id}/convert`)).data;
  },
};
