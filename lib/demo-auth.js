import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
export const DEMO_SESSION_COOKIE = "calendar-demo-session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const MAX_SESSION_LENGTH = 2048;
export function getDemoAuthConfig() {
    const loginId = process.env.DEMO_LOGIN_ID;
    const password = process.env.DEMO_LOGIN_PASSWORD;
    const accountsJson = process.env.DEMO_LOGIN_ACCOUNTS?.trim();
    const secret = process.env.DEMO_AUTH_SECRET;
    if (!loginId && !password && !accountsJson && !secret) {
        return null;
    }
    if (!secret || secret.length < 32) {
        throw new Error("デモ認証には32文字以上のDEMO_AUTH_SECRETが必要です。");
    }
    const accounts = [];
    if (loginId || password) {
        if (!loginId?.trim() || !password) {
            throw new Error("DEMO_LOGIN_IDとDEMO_LOGIN_PASSWORDは両方設定してください。");
        }
        accounts.push(validateDemoAccount({ loginId, password }));
    }
    if (accountsJson) {
        let parsedAccounts;
        try {
            parsedAccounts = JSON.parse(accountsJson);
        }
        catch {
            throw new Error("DEMO_LOGIN_ACCOUNTSはログイン情報を含むJSON配列で設定してください。");
        }
        if (!Array.isArray(parsedAccounts) || parsedAccounts.length === 0) {
            throw new Error("DEMO_LOGIN_ACCOUNTSには1件以上のアカウントが必要です。");
        }
        accounts.push(...parsedAccounts.map(validateDemoAccount));
    }
    if (accounts.length === 0) {
        throw new Error("DEMO_LOGIN_IDとDEMO_LOGIN_PASSWORD、またはDEMO_LOGIN_ACCOUNTSを設定してください。");
    }
    const normalizedIds = accounts.map((account) => account.loginId.toLowerCase());
    if (new Set(normalizedIds).size !== normalizedIds.length) {
        throw new Error("デモログインIDは重複しないように設定してください。");
    }
    return { accounts, secret };
}
function validateDemoAccount(value) {
    if (typeof value !== "object" ||
        value === null ||
        !("loginId" in value) ||
        !("password" in value) ||
        typeof value.loginId !== "string" ||
        typeof value.password !== "string") {
        throw new Error("各デモアカウントにはloginIdとpasswordが必要です。");
    }
    const loginId = value.loginId.trim();
    if (!loginId ||
        loginId.length > 254 ||
        value.password.length < 8 ||
        value.password.length > 128) {
        throw new Error("デモアカウントのIDは254文字以下、パスワードは8〜128文字にしてください。");
    }
    return { loginId, password: value.password };
}
function createUserId(loginId, secret) {
    return createHmac("sha256", secret)
        .update(loginId.trim().toLowerCase())
        .digest("hex");
}
function createSignature(payload, secret) {
    return createHmac("sha256", secret).update(payload).digest();
}
function matchesSecret(provided, expected, secret) {
    const providedDigest = createHmac("sha256", secret)
        .update(provided)
        .digest();
    const expectedDigest = createHmac("sha256", secret)
        .update(expected)
        .digest();
    return timingSafeEqual(providedDigest, expectedDigest);
}
export function authenticateDemoCredentials(loginId, password, config) {
    const normalizedId = loginId.trim().toLowerCase();
    let authenticatedLoginId = null;
    for (const account of config.accounts) {
        const idMatches = matchesSecret(normalizedId, account.loginId.toLowerCase(), config.secret);
        const passwordMatches = matchesSecret(password, account.password, config.secret);
        if (idMatches && passwordMatches) {
            authenticatedLoginId = account.loginId;
        }
    }
    return authenticatedLoginId;
}
export function createDemoSession(loginId, secret, now = Date.now()) {
    const payload = Buffer.from(JSON.stringify({
        loginId,
        expiresAt: now + SESSION_DURATION_SECONDS * 1000,
    })).toString("base64url");
    const signature = createSignature(payload, secret).toString("base64url");
    return `${payload}.${signature}`;
}
export function verifyDemoSession(token, config, now = Date.now()) {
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
    if (suppliedSignature.length !== expectedSignature.length ||
        !timingSafeEqual(suppliedSignature, expectedSignature)) {
        return null;
    }
    try {
        const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (typeof parsed !== "object" ||
            parsed === null ||
            !("loginId" in parsed) ||
            !("expiresAt" in parsed) ||
            typeof parsed.loginId !== "string" ||
            !config.accounts.some((account) => account.loginId === parsed.loginId) ||
            typeof parsed.expiresAt !== "number" ||
            parsed.expiresAt <= now) {
            return null;
        }
        return {
            loginId: parsed.loginId,
            userId: createUserId(parsed.loginId, config.secret),
        };
    }
    catch {
        return null;
    }
}
export const demoSessionDurationSeconds = SESSION_DURATION_SECONDS;
