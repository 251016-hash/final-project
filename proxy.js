import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { getSupabaseConfig } from "./lib/supabase/config";
export async function proxy(request) {
    const config = getSupabaseConfig();
    if (!config) {
        return NextResponse.next({ request });
    }
    let response = NextResponse.next({ request });
    const supabase = createServerClient(config.url, config.publishableKey, {
        cookies: {
            getAll() {
                return request.cookies.getAll();
            },
            setAll(cookiesToSet, headers) {
                cookiesToSet.forEach(({ name, value }) => {
                    request.cookies.set(name, value);
                });
                response = NextResponse.next({ request });
                cookiesToSet.forEach(({ name, value, options }) => {
                    response.cookies.set(name, value, options);
                });
                Object.entries(headers).forEach(([name, value]) => {
                    response.headers.set(name, value);
                });
            },
        },
    });
    const { error } = await supabase.auth.getClaims();
    if (error) {
        console.error("Supabaseのログインセッションを確認できませんでした。", error);
        throw error;
    }
    return response;
}
export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
