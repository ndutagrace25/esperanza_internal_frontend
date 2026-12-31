import { useCallback, useEffect, useRef, useState } from "react";
import type { PaginatedResponse } from "../types";

const PAGE_SIZE = 20;

type Fetcher<T, S extends string> = (params: {
  page: number;
  limit: number;
  search?: string;
  status?: S;
}) => Promise<PaginatedResponse<T>>;

/** Server-side paginated list with debounced search and a status filter. */
export function usePaginatedList<T, S extends string>(
  fetcher: Fetcher<T, S>,
  { enabled, initialStatus = "" }: { enabled: boolean; initialStatus?: S | "" }
) {
  const [result, setResult] = useState<PaginatedResponse<T> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatusValue] = useState<S | "">(initialStatus);
  const [page, setPage] = useState(1);
  const latestRequest = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetcher({
        page,
        limit: PAGE_SIZE,
        ...(search && { search }),
        ...(status && { status }),
      });
      // A slower, older request must not overwrite a newer one
      if (request !== latestRequest.current) return;
      setResult(response);
      // The last row of the last page may just have gone
      if (response.data.length === 0 && page > 1) {
        setPage(Math.max(1, response.pagination.totalPages));
      }
    } catch {
      if (request === latestRequest.current) setError("Failed to load the list");
    } finally {
      if (request === latestRequest.current) setIsLoading(false);
    }
  }, [fetcher, page, search, status]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return {
    rows: result?.data ?? [],
    pagination: result?.pagination,
    isFirstLoad: isLoading && !result,
    isLoading,
    error,
    setError,
    searchInput,
    setSearchInput,
    status,
    setStatus: (value: S | "") => {
      setStatusValue(value);
      setPage(1);
    },
    page,
    setPage,
    reload,
  };
}
