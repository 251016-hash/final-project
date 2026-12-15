import React, { Suspense } from "react";
import { connection } from "next/server";
import CalendarApp from "./calendar";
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
async function CalendarForToday() {
  await connection();
  return /*#__PURE__*/ React.createElement(CalendarApp, {
    todayKey: getTodayInJapan(),
  });
}
export default function Home() {
  return /*#__PURE__*/ React.createElement(
    Suspense,
    {
      fallback: /*#__PURE__*/ React.createElement(
        "main",
        {
          className: "app-shell",
        },
        /*#__PURE__*/ React.createElement(
          "p",
          {
            role: "status",
          },
          "カレンダーを読み込んでいます...",
        ),
      ),
    },
    /*#__PURE__*/ React.createElement(CalendarForToday, null),
  );
}
