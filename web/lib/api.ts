export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public data?: any) {
    super(message);
  }
}

interface Options {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  keepalive?: boolean;
}

/** Calls the Express API through the Next.js proxy. Throws ApiError with the server's message. */
export async function api<T = any>(path: string, opts: Options = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    headers: { ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...opts.headers },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: 'include',
    cache: 'no-store',
    keepalive: opts.keepalive,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = data?.error ?? (res.status >= 500 ? 'Server is not responding. Is the API running?' : `Request failed (${res.status})`);
    throw new ApiError(msg, res.status, data?.code, data);
  }
  return data as T;
}
