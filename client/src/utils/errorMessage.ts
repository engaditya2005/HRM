type ApiErrorShape = {
  response?: {
    data?: {
      message?: string;
      error?: string;
    };
  };
  message?: string;
};

export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (!error || typeof error !== "object") return fallback;
  const apiError = error as ApiErrorShape;
  return apiError.response?.data?.message || apiError.response?.data?.error || apiError.message || fallback;
};

