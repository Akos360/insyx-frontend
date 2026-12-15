// NestJS error body: { message: string | string[]; code?: string }.
type ApiErrorBody = { message?: string | string[]; code?: string };

function errorBody(err: unknown): ApiErrorBody | undefined {
  return (err as { response?: { data?: ApiErrorBody } })?.response?.data;
}

export function apiErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const message = errorBody(err)?.message;
  if (Array.isArray(message)) return message.join(" ");
  return message ?? fallback;
}

export function apiErrorCode(err: unknown): string | undefined {
  return errorBody(err)?.code;
}
