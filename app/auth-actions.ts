"use server";

import { cookies } from "next/headers";
import {
  createDemoSession,
  DEMO_SESSION_COOKIE,
  getDemoAuthConfig,
  verifyDemoCredentials,
  demoSessionDurationSeconds,
} from "../lib/demo-auth";

type DemoLoginResult = {
  ok: boolean;
  error?: string;
};

export async function loginWithDemo(formData: FormData): Promise<DemoLoginResult> {
  const config = getDemoAuthConfig();
  if (!config) {
    return {
      ok: false,
      error: "デモログインが設定されていません。",
    };
  }

  const loginId = formData.get("loginId");
  const password = formData.get("password");
  if (
    typeof loginId !== "string" ||
    typeof password !== "string" ||
    loginId.length > 254 ||
    password.length > 128 ||
    !verifyDemoCredentials(loginId, password, config)
  ) {
    return {
      ok: false,
      error: "ログインIDまたはパスワードを確認してください。",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(
    DEMO_SESSION_COOKIE,
    createDemoSession(config.loginId, config.secret),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: demoSessionDurationSeconds,
    },
  );

  return { ok: true };
}

export async function logoutWithDemo() {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_SESSION_COOKIE);
}
