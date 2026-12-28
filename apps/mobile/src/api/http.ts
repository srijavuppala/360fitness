/** Small JSON client for the 360 Fitness API. Pure, so it can be tested without a phone. */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export type Client = <T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
) => Promise<T>;

export function createClient(options: {
  baseUrl: string;
  getToken: () => string | null;
  /** Told when a signed-in request is refused, with the server's reason. */
  onUnauthorized?: (message: string) => void;
  fetchImpl?: typeof fetch;
}): Client {
  const doFetch = options.fetchImpl ?? fetch;
  return async function request<T>(
    method: string,
    path: string,
    body?: unknown,
  ) {
    const token = options.getToken();
    let res: Response;
    try {
      res = await doFetch(options.baseUrl + path, {
        method,
        headers: {
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(
        0,
        "Can't reach the 360 Fitness server. Check that it's running and your phone is on the same Wi-Fi.",
      );
    }
    const text = await res.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = undefined;
    }
    if (!res.ok) {
      const err = (data ?? {}) as {
        error?: string;
        fields?: Record<string, string>;
      };
      const message = err.error ?? "Something went wrong. Please try again.";
      if (res.status === 401 && token) options.onUnauthorized?.(message);
      throw new ApiError(res.status, message, err.fields);
    }
    return data as T;
  } as Client;
}
