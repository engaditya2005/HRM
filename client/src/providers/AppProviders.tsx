import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "react-hot-toast";
import type { ReactNode } from "react";
import AuthProvider from "../components/providers/AuthProvider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      //   refetchOnWindowFocus: false,
      // retry: 1,
      refetchOnWindowFocus: true,   // ✅ auto-refetch when tab gets focus
      refetchOnReconnect: true,     // ✅ auto-refetch when internet reconnects
      retry: 2,
      staleTime: 30 * 1000,         // data fresh for 30s, then refetch on focus
    },
  },
});

const AppProviders = ({ children }: { children: ReactNode }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: "var(--color-bg-card)",
            color: "var(--color-text)",
            border: "1px solid var(--color-border)",
          },
        }}
      />
      {import.meta.env.DEV && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </QueryClientProvider>
  );
};

export default AppProviders;
