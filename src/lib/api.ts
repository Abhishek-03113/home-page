/**
 * Thin API layer for the Hono companion server.
 * When no base URL is configured, read operations return null and
 * write operations throw — the homepage requires the API for persistence.
 */
const BASE =
  (import.meta.env["VITE_API_URL"] as string | undefined)?.replace(/\/$/, "") ??
  (import.meta.env.DEV ? "" : "");

export const hasApi = BASE.length > 0 || import.meta.env.DEV;

export function apiUrl(path: string): string {
  if (!hasApi) return path;
  return `${BASE}${path}`;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!hasApi) return null;
  try {
    const res = await fetch(apiUrl(path), {
      ...init,
      headers: { Accept: "application/json", ...init?.headers },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!hasApi) throw new ApiError(0, "API not configured");
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: { Accept: "application/json", ...init?.headers },
  });
  if (!res.ok) {
    throw new ApiError(res.status, await parseError(res));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function apiPost<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: JSON.stringify(body),
  });
}

export async function apiPut<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    method: "PUT",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: JSON.stringify(body),
  });
}

export async function apiPatch<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    method: "PATCH",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: JSON.stringify(body),
  });
}

export async function apiDelete(path: string, init?: RequestInit): Promise<void> {
  await apiFetch<void>(path, { method: "DELETE", ...init });
}

export async function apiUpload<T>(path: string, file: File, init?: RequestInit): Promise<T> {
  if (!hasApi) throw new ApiError(0, "API not configured");
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(apiUrl(path), {
    method: "POST",
    ...init,
    body: form,
  });
  if (!res.ok) {
    throw new ApiError(res.status, await parseError(res));
  }
  return (await res.json()) as T;
}
