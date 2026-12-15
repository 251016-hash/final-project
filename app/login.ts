"use client";

import React, { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { loginWithDemo } from "./auth-actions";
import { createClient } from "../lib/supabase/client";

type AuthMode = "supabase" | "demo" | "unavailable";

type LoginProps = {
  mode: AuthMode;
};

export default function LoginPanel({ mode }: LoginProps) {
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isConfigured = mode !== "unavailable";
  const isDemoMode = mode === "demo";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isConfigured || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      if (isDemoMode) {
        const result = await loginWithDemo(new FormData(event.currentTarget));
        if (!result.ok) {
          setErrorMessage(
            result.error ?? "ログインIDまたはパスワードを確認してください。",
          );
          return;
        }
      } else {
        const { error } = await createClient().auth.signInWithPassword({
          email: loginId.trim(),
          password,
        });
        if (error) {
          throw error;
        }
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("ログイン処理に失敗しました。", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "認証に失敗しました。入力内容をご確認ください。",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const loginIdLabel = isDemoMode ? "ログインID" : "メールアドレス";

  return React.createElement(
    "main",
    { className: "auth-shell" },
    React.createElement(
      "section",
      { className: "auth-card", "aria-labelledby": "auth-title" },
      React.createElement(
        "div",
        { className: "auth-brand-mark", "aria-hidden": "true" },
        React.createElement(
          "svg",
          { viewBox: "0 0 28 28", fill: "none" },
          React.createElement("rect", {
            x: "3.5",
            y: "5.5",
            width: "21",
            height: "19",
            rx: "5",
            stroke: "currentColor",
            strokeWidth: "1.8",
          }),
          React.createElement("path", {
            d: "M9 3.5v4M19 3.5v4M4 11h20",
            stroke: "currentColor",
            strokeWidth: "1.8",
            strokeLinecap: "round",
          }),
          React.createElement("path", {
            d: "m10.5 17 2.2 2.2 4.8-4.8",
            stroke: "currentColor",
            strokeWidth: "1.8",
            strokeLinecap: "round",
            strokeLinejoin: "round",
          }),
        ),
      ),
      React.createElement("p", { className: "auth-eyebrow" }, "MY PLANNER"),
      React.createElement("h1", { id: "auth-title" }, "TODOカレンダー"),
      React.createElement(
        "form",
        { className: "auth-form", method: "post", onSubmit: submit },
        React.createElement("label", { htmlFor: "auth-login-id" }, loginIdLabel),
        React.createElement("input", {
          id: "auth-login-id",
          name: isDemoMode ? "loginId" : "email",
          type: isDemoMode ? "text" : "email",
          autoComplete: "username",
          required: true,
          maxLength: 254,
          value: loginId,
          disabled: !isConfigured || isSubmitting,
          onChange: (event: ChangeEvent<HTMLInputElement>) =>
            setLoginId(event.target.value),
          placeholder: isDemoMode ? "ユーザーID" : "テスト用メールアドレス",
        }),
        React.createElement(
          "label",
          { htmlFor: "auth-password" },
          "パスワード",
        ),
        React.createElement("input", {
          id: "auth-password",
          name: "password",
          type: "password",
          autoComplete: "current-password",
          required: true,
          minLength: 8,
          maxLength: 128,
          value: password,
          disabled: !isConfigured || isSubmitting,
          onChange: (event: ChangeEvent<HTMLInputElement>) =>
            setPassword(event.target.value),
          placeholder: "8文字以上",
        }),
        mode === "unavailable" &&
          React.createElement(
            "p",
            { className: "auth-notice", role: "status" },
            "Supabase未設定です。デモログインを使う場合はDEMO_LOGIN_ID、DEMO_LOGIN_PASSWORD、DEMO_AUTH_SECRETを設定してください。",
          ),
        errorMessage &&
          React.createElement(
            "p",
            { className: "auth-error", role: "alert" },
            errorMessage,
          ),
        React.createElement(
          "button",
          {
            className: "auth-submit",
            type: "submit",
            disabled: !isConfigured || isSubmitting,
          },
          isSubmitting ? "処理中..." : "ログイン",
        ),
      ),
    ),
  );
}
