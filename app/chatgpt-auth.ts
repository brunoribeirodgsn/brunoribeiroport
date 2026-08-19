import { headers } from "next/headers";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type ChatGPTUser = {
  displayName: string;
  email: string;
  fullName: string | null;
};

const USER_EMAIL_HEADER = "oai-authenticated-user-email";
const USER_FULL_NAME_HEADER = "oai-authenticated-user-full-name";
const USER_FULL_NAME_ENCODING_HEADER =
  "oai-authenticated-user-full-name-encoding";
const PERCENT_ENCODED_UTF8 = "percent-encoded-utf-8";
const SIGN_IN_PATH = "/signin-with-chatgpt";
const SIGN_OUT_PATH = "/signout-with-chatgpt";
const CALLBACK_PATH = "/callback";
const ADMIN_EMAIL = "lobaoslipknot@gmail.com";
const ADMIN_SESSION_COOKIE = "bruno_admin_session";
const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  const requestHeaders = await headers();
  const email = requestHeaders.get(USER_EMAIL_HEADER);
  if (!email) return null;

  const encodedFullName = requestHeaders.get(USER_FULL_NAME_HEADER);
  const fullName =
    encodedFullName &&
    requestHeaders.get(USER_FULL_NAME_ENCODING_HEADER) === PERCENT_ENCODED_UTF8
      ? safeDecodeURIComponent(encodedFullName)
      : null;

  return {
    displayName: fullName ?? email,
    email,
    fullName,
  };
}

export async function requireChatGPTUser(
  returnTo: string,
): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) return user;

  redirect(chatGPTSignInPath(returnTo));
}

export function isAdminUser(user: ChatGPTUser | null): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  return user?.email.toLowerCase() === ADMIN_EMAIL;
}

export async function getAdminUser(): Promise<ChatGPTUser | null> {
  if (process.env.NODE_ENV !== "production") {
    return {
      displayName: "Bruno Ribeiro",
      email: "preview@local",
      fullName: "Bruno Ribeiro",
    };
  }

  const chatGPTUser = await getChatGPTUser();
  if (isAdminUser(chatGPTUser)) return chatGPTUser;

  return getPasswordSessionUser();
}

export async function requireAdminUser(returnTo: string): Promise<ChatGPTUser> {
  const user = await getAdminUser();
  if (!user) redirect(`/admin/login?return_to=${encodeURIComponent(returnTo)}`);
  return user;
}

export function adminPasswordConfigured(): boolean {
  return Boolean(adminPassword());
}

export async function createAdminSession(password: string): Promise<boolean> {
  const configuredPassword = adminPassword();
  if (!configuredPassword || password !== configuredPassword) return false;

  const expiresAt = Date.now() + ADMIN_SESSION_MAX_AGE * 1000;
  const payload = base64UrlEncode(
    JSON.stringify({ email: ADMIN_EMAIL, name: "Bruno Ribeiro", exp: expiresAt }),
  );
  const signature = await signAdminPayload(payload);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, `${payload}.${signature}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return true;
}

export function chatGPTSignInPath(returnTo: string): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function chatGPTSignOutPath(returnTo = "/"): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_OUT_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

function safeRelativeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";

  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local") return "/";
  if (isReservedAuthPath(url.pathname)) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}

function isReservedAuthPath(pathname: string): boolean {
  return (
    pathname === SIGN_IN_PATH ||
    pathname === SIGN_OUT_PATH ||
    pathname === CALLBACK_PATH
  );
}

async function getPasswordSessionUser(): Promise<ChatGPTUser | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!value) return null;

  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;
  if ((await signAdminPayload(payload)) !== signature) return null;

  try {
    const session = JSON.parse(base64UrlDecode(payload)) as {
      email?: string;
      name?: string;
      exp?: number;
    };
    if (!session.exp || session.exp < Date.now()) return null;
    return {
      displayName: session.name || session.email || "Administrador",
      email: session.email || ADMIN_EMAIL,
      fullName: session.name || null,
    };
  } catch {
    return null;
  }
}

function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD || process.env.ADMIN_ACCESS_PASSWORD || null;
}

async function signAdminPayload(payload: string): Promise<string> {
  const secret = process.env.ADMIN_SESSION_SECRET || adminPassword();
  if (!secret) return "";

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return base64UrlEncode(String.fromCharCode(...new Uint8Array(signature)));
}

function base64UrlEncode(value: string): string {
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );
  return atob(padded);
}

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
