interface ApiErrorShape {
  response?: { status?: number; data?: { error?: string; errorCode?: string } };
  customMessage?: string;
  message?: string;
}

/** Prefer the server's safe text, then the custom client message, then the screen's own fallback. */
export const readApiError = (err: unknown, fallback: string): string => {
  const shape = err as ApiErrorShape;
  return shape?.response?.data?.error || shape?.customMessage || fallback;
};

export const readApiErrorCode = (err: unknown): string | undefined =>
  (err as ApiErrorShape)?.response?.data?.errorCode;

