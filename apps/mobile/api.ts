import * as SecureStore from "expo-secure-store";

export type Session = { username: string; token: string };
const origin =
  process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? "http://127.0.0.1:3000" : "");
export function url(path: string) {
  if (!origin || (!__DEV__ && !origin.startsWith("https://")))
    throw new Error(
      "Set EXPO_PUBLIC_API_URL to your HTTPS web server before building.",
    );
  return new URL(path, origin).href;
}
const sessionKey = "hirono.session." + origin.replace(/[^a-zA-Z0-9.-]/g, "_");
export async function restore(): Promise<Session | null> {
  const value = await SecureStore.getItemAsync(sessionKey);
  return value ? JSON.parse(value) : null;
}
export async function persist(session: Session | null) {
  if (session)
    await SecureStore.setItemAsync(sessionKey, JSON.stringify(session));
  else await SecureStore.deleteItemAsync(sessionKey);
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  token?: string,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const form = payload instanceof FormData;
  const response = await fetch(url("/api/" + path), {
    method,
    credentials: "omit",
    headers: {
      "x-hirono-client": "android",
      ...(token && { Authorization: "Bearer " + token }),
      ...(payload && !form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? payload : JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(
      error.error || "Request failed (" + response.status + ").",
      response.status,
    );
  }
  return response.json();
}
export type Client = <T>(
  path: string,
  method?: string,
  payload?: unknown,
) => Promise<T>;
