import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const DEMO_SESSION_COOKIE = "calendar-demo-session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const MAX_SESSION_LENGTH = 2048;

export type DemoAuthConfig = {
  loginId: string;
  password: string;
  secret: string;
};

export type DemoSession = {
  loginId: string;
  userId: string;
};

export function getDemoAuthConfig(): DemoAuthConfig | null {
  const loginId = process.env.DEMO_LOGIN_ID;
  const password = process.env.DEMO_LOGIN_PASSWORD;
  const secret = process.env.DEMO_AUTH_SECRET;

  if (!loginId && !password && !secret) {
    return null;
  }

  if (
    !loginId?.trim() ||
    loginId.length > 254 ||
    !password ||
    password.length < 8 ||
    password.length > 128 ||
    !secret ||
    secret.length < 32
  ) {
    throw new Error(
      "デモ認証にはDEMO_LOGIN_ID、DEMO_LOGIN_PASSWORDと32文字以上のDEMO_AUTH_SECRETが必要です。",
    );
  }

  return { loginId: loginId.trim(), password, secret };
}

function createUserId(loginId: string, secret: string) {
  return createHmac("sha256", secret)
    .update(loginId.trim().toLowerCase())
    .digest("hex");
}

function createSignature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest();
}

function matchesSecret(provided: string, expected: string, secret: string) {
  const providedDigest = createHmac("sha256", secret)
    .update(provided)
    .digest();
  const expectedDigest = createHmac("sha256", secret)
    .update(expected)
    .digest();

  return timingSafeEqual(providedDigest, expectedDigest);
}

export function verifyDemoCredentials(
  loginId: string,
  password: string,
  config: DemoAuthConfig,
) {
  return (
    matchesSecret(loginId.trim(), config.loginId, config.secret) &&
    matchesSecret(password, config.password, config.secret)
  );
}

export function createDemoSession(
  loginId: string,
  secret: string,
  now = Date.now(),
) {
  const payload = Buffer.from(
    JSON.stringify({
      loginId,
      expiresAt: now + SESSION_DURATION_SECONDS * 1000,
    }),
  ).toString("base64url");
  const signature = createSignature(payload, secret).toString("base64url");

  return `${payload}.${signature}`;
}

export function verifyDemoSession(
  token: string | undefined,
  config: DemoAuthConfig,
  now = Date.now(),
): DemoSession | null {
  if (!token || token.length > MAX_SESSION_LENGTH) {
    return null;
  }

  const separator = token.indexOf(".");
  if (separator <= 0 || separator === token.length - 1) {
    return null;
  }

  const payload = token.slice(0, separator);
  const suppliedSignature = Buffer.from(token.slice(separator + 1), "base64url");
  const expectedSignature = createSignature(payload, config.secret);
  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("loginId" in parsed) ||
      !("expiresAt" in parsed) ||
      typeof parsed.loginId !== "string" ||
      parsed.loginId !== config.loginId ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= now
    ) {
      return null;
    }

    return {
      loginId: parsed.loginId,
      userId: createUserId(parsed.loginId, config.secret),
    };
  } catch {
    return null;
  }
}

export const demoSessionDurationSeconds = SESSION_DURATION_SECONDS;
