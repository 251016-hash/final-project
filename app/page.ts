import React, { Suspense, createElement } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import {
  DEMO_SESSION_COOKIE,
  getDemoAuthConfig,
  verifyDemoSession,
} from "../lib/demo-auth";
import { getSupabaseConfig } from "../lib/supabase/config";
import { createClient } from "../lib/supabase/server";
import CalendarApp from "./calendar";
import LoginPanel from "./login";

export const metadata: Metadata = {
  title: "TODOカレンダー",
  description: "ログインして、自分の予定とメモを管理できます。",
};

function getTodayInJapan() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const valueOf = (type: string) =>
    parts.find((part) => part.type === type)?.value;
  const year = valueOf("year");
  const month = valueOf("month");
  const day = valueOf("day");
  if (!year || !month || !day) {
    throw new Error("今日の日付を取得できませんでした。");
  }
  return `${year}-${month}-${day}`;
}

async function HomeContent() {
  await connection();
  if (getSupabaseConfig()) {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("ログイン状態を確認できませんでした。", error);
      throw new Error("ログイン状態を確認できませんでした。再読み込みしてください。");
    }

    if (!user) {
      return createElement(LoginPanel, { mode: "supabase" });
    }

    return createElement(CalendarApp, {
      todayKey: getTodayInJapan(),
      userId: user.id,
      userEmail: user.email ?? "",
      authMode: "supabase",
    });
  }

  const demoConfig = getDemoAuthConfig();
  if (!demoConfig) {
    return createElement(LoginPanel, { mode: "unavailable" });
  }

  const cookieStore = await cookies();
  const session = verifyDemoSession(
    cookieStore.get(DEMO_SESSION_COOKIE)?.value,
    demoConfig,
  );
  if (!session) {
    return createElement(LoginPanel, { mode: "demo" });
  }

  return createElement(CalendarApp, {
    todayKey: getTodayInJapan(),
    userId: session.userId,
    userEmail: session.loginId,
    authMode: "demo",
  });
}

export default function Home() {
  return React.createElement(
    Suspense,
    {
      fallback: createElement(
        "main",
        { className: "app-shell" },
        createElement(
          "p",
          { role: "status" },
          "カレンダーを読み込んでいます...",
        ),
      ),
    },
    createElement(HomeContent),
  );
}
