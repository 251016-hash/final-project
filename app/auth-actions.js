"use server";
import { cookies } from "next/headers";
import { createDemoSession, DEMO_SESSION_COOKIE, getDemoAuthConfig, authenticateDemoCredentials, demoSessionDurationSeconds, } from "../lib/demo-auth";
export async function loginWithDemo(formData) {
    const config = getDemoAuthConfig();
    if (!config) {
        return {
            ok: false,
            error: "デモログインが設定されていません。",
        };
    }
    const loginId = formData.get("loginId");
    const password = formData.get("password");
    if (typeof loginId !== "string" || typeof password !== "string") {
        return {
            ok: false,
            error: "ログインIDまたはパスワードを確認してください。",
        };
    }
    if (loginId.length > 254 || password.length > 128) {
        return {
            ok: false,
            error: "ログインIDまたはパスワードを確認してください。",
        };
    }
    const authenticatedLoginId = authenticateDemoCredentials(loginId, password, config);
    if (!authenticatedLoginId) {
        return {
            ok: false,
            error: "ログインIDまたはパスワードを確認してください。",
        };
    }
    const cookieStore = await cookies();
    cookieStore.set(DEMO_SESSION_COOKIE, createDemoSession(authenticatedLoginId, config.secret), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: demoSessionDurationSeconds,
    });
    return { ok: true };
}
export async function logoutWithDemo() {
    const cookieStore = await cookies();
    cookieStore.delete(DEMO_SESSION_COOKIE);
}
