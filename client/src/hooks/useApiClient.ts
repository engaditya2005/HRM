import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { AxiosRequestConfig, AxiosResponse } from "axios";
import rawApi from "../lib/api";

export const useApiClient = () => {
  const queryClient = useQueryClient();

  const get = useCallback(
    (url: string, config?: AxiosRequestConfig): Promise<AxiosResponse> =>
      queryClient.fetchQuery({
        queryKey: ["http:get", url, config?.params ?? null],
        queryFn: () => rawApi.get(url, config),
        staleTime: 0,
      }),
    [queryClient],
  );

  const post = useCallback(
    (
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<AxiosResponse> =>
      rawApi.post(url, data, config),
    [],
  );

  const put = useCallback(
    (
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<AxiosResponse> =>
      rawApi.put(url, data, config),
    [],
  );

  const patch = useCallback(
    (
      url: string,
      data?: unknown,
      config?: AxiosRequestConfig,
    ): Promise<AxiosResponse> =>
      rawApi.patch(url, data, config),
    [],
  );

  const del = useCallback(
    (url: string, config?: AxiosRequestConfig): Promise<AxiosResponse> =>
      rawApi.delete(url, config),
    [],
  );

  return useMemo(
    () => ({
      get,
      post,
      put,
      patch,
      delete: del,
    }),
    [get, post, put, patch, del],
  );
};

