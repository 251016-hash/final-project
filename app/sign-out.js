"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { logoutWithDemo } from "./auth-actions";
import { createClient } from "../lib/supabase/client";
export default function SignOutButton({ authMode, }) {
    const router = useRouter();
    const [errorMessage, setErrorMessage] = useState("");
    const [isSigningOut, setIsSigningOut] = useState(false);
    async function signOut() {
        if (isSigningOut) {
            return;
        }
        setIsSigningOut(true);
        setErrorMessage("");
        try {
            if (authMode === "demo") {
                await logoutWithDemo();
            }
            else {
                const { error } = await createClient().auth.signOut();
                if (error) {
                    throw error;
                }
            }
            router.replace("/");
            router.refresh();
        }
        catch (error) {
            console.error("ログアウトできませんでした。", error);
            setErrorMessage("ログアウトできませんでした。通信状態をご確認ください。");
        }
        finally {
            setIsSigningOut(false);
        }
    }
    return React.createElement(React.Fragment, null, React.createElement("button", {
        className: "sign-out-button",
        type: "button",
        onClick: signOut,
        disabled: isSigningOut,
    }, isSigningOut ? "処理中..." : "ログアウト"), errorMessage &&
        React.createElement("span", { className: "sign-out-error", role: "alert" }, errorMessage));
}
