"use client";
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";
export function createClient() {
    const config = getSupabaseConfig();
    if (!config) {
        throw new Error("Supabaseの環境変数が設定されていません。");
    }
    return createBrowserClient(config.url, config.publishableKey);
}
