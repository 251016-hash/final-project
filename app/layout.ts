import type { Metadata } from "next";
import React from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
export const metadata: Metadata = {
  title: "よりみちカレンダー | 予定とメモ",
  description: "カレンダーに予定やメモを書き留めて、期限ごとに確認できます。",
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return /*#__PURE__*/ React.createElement(
    "html",
    {
      lang: "ja",
      className: `${geistSans.variable} ${geistMono.variable} h-full antialiased`,
    },
    /*#__PURE__*/ React.createElement(
      "body",
      {
        className: "min-h-full flex flex-col",
      },
      children,
    ),
  );
}
