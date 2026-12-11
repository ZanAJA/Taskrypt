import "server-only";
import { cookies, headers } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { atomic, get, put, remove } from "./workspace-db";
import type { Profile } from "../workspace-types";

export const sessionCookie = "taskrypt-session";

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function firstHeaderValue(value: string | null) {
  return value?.split(",", 1)[0]?.trim();
}

function normalizeOrigin(value: string) {
  return new URL(value).origin;
}

function configuredOrigins() {
  const values = [
    process.env.TASKRYPT_PUBLIC_ORIGIN,
    process.env.AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  ];
  const origins: string[] = [];
  for (const value of values) {
    if (!value?.trim()) continue;
    try {
      origins.push(normalizeOrigin(value.trim()));
    } catch {
      /* Ignore malformed env origins. */
    }
  }
  return origins;
}

function cookieSecure(header: Headers) {
  if (process.env.TASKRYPT_COOKIE_SECURE === "1") return true;
  if (process.env.TASKRYPT_COOKIE_SECURE === "0") return false;
  if (process.env.NODE_ENV === "production") return true;
  if (process.env.TASKRYPT_TRUST_PROXY === "1") {
    return firstHeaderValue(header.get("x-forwarded-proto")) === "https";
  }
  return false;
}

function sessionCookieOptions(header: Headers) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(header),
    path: "/",
    maxAge: 30 * 86400,
  };
}

export async function establishSession(user: string, previousKey: string) {
  const token = randomBytes(32).toString("hex");
  const jar = await cookies();
  const header = await headers();
  atomic(() => {
    remove("sessions", previousKey);
    remove("challenges", previousKey);
    put("sessions", digest(token), { user, expires: Date.now() + 30 * 86400000 });
  });
  jar.set(sessionCookie, token, sessionCookieOptions(header));
}

type SessionOptions = {
  /** When false, missing/expired cookies do not mint a guest profile. */
  createGuest?: boolean;
};

export async function session(options: SessionOptions = {}) {
  const createGuest = options.createGuest !== false;
  const jar = await cookies();
  const header = await headers();
  let token = jar.get(sessionCookie)?.value;
  let key = token ? digest(token) : undefined;
  let record = key
    ? get<{ user: string; expires: number }>("sessions", key)
    : undefined;

  if (record && record.expires < Date.now()) {
    remove("sessions", key!);
    remove("challenges", key!);
    record = undefined;
  }

  if (!record) {
    if (!createGuest) {
      throw new Error("Sign in required.");
    }
    token = randomBytes(32).toString("hex");
    key = digest(token);
    const id = `guest-${randomBytes(12).toString("hex")}`;
    record = { user: id, expires: Date.now() + 30 * 86400000 };
    put("profiles", id, {
      id,
      name: "Your workspace",
      bio: "",
      skills: [],
      portfolio: "",
      joined: Date.now(),
    } satisfies Profile);
    put("sessions", key, record);
    jar.set(sessionCookie, token, sessionCookieOptions(header));
  }

  const me = get<Profile>("profiles", record.user);
  if (!me) {
    if (key) {
      remove("sessions", key);
      remove("challenges", key);
    }
    jar.delete(sessionCookie);
    throw new Error("Session expired. Refresh and try again.");
  }

  return { me, key: key! };
}

/** Client IP key for rate limits. Only trusts X-Forwarded-For when TASKRYPT_TRUST_PROXY=1. */
export function clientRateKey(request: Request) {
  if (process.env.TASKRYPT_TRUST_PROXY === "1") {
    const forwarded = firstHeaderValue(request.headers.get("x-forwarded-for"));
    if (forwarded) return digest(`ip:${forwarded}`);
  }
  try {
    return digest(`origin:${new URL(request.url).origin}`);
  } catch {
    return digest("ip:unknown");
  }
}

/**
 * CSRF guard for cookie-authenticated mutating routes.
 * Prefer TASKRYPT_PUBLIC_ORIGIN / AUTH_URL / NEXT_PUBLIC_APP_URL.
 * Never trusts client X-Forwarded-* unless TASKRYPT_TRUST_PROXY=1.
 */
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) throw new Error("Request origin rejected.");

  const allowed = new Set<string>([new URL(request.url).origin, ...configuredOrigins()]);

  if (process.env.TASKRYPT_TRUST_PROXY === "1") {
    const forwardedHost = firstHeaderValue(request.headers.get("x-forwarded-host"));
    const forwardedProtocol = firstHeaderValue(request.headers.get("x-forwarded-proto")) || "https";
    if (forwardedHost) {
      try {
        allowed.add(normalizeOrigin(`${forwardedProtocol}://${forwardedHost}`));
      } catch {
        throw new Error("Request origin rejected.");
      }
    }
  }

  let normalized: string;
  try {
    normalized = normalizeOrigin(origin);
  } catch {
    throw new Error("Request origin rejected.");
  }

  if (!allowed.has(normalized)) throw new Error("Request origin rejected.");
}
