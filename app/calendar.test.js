import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CalendarApp from "./calendar";
jest.mock("next/link", () => ({
    __esModule: true,
    default: (props) =>
    /*#__PURE__*/ React.createElement("a", props),
}));
jest.mock("./sign-out", () => ({
    __esModule: true,
    default: () => React.createElement("button", { type: "button" }, "ログアウト"),
}));
const TODAY = "2026-12-14";
const USER_ID = "test-user";
const STORAGE_KEY = `calendar-memos:${USER_ID}`;
function installFetchMock(holidays = {}) {
    const fetchMock = Object.keys(holidays).length > 0
        ? jest.fn().mockResolvedValue({
            ok: true,
            json: async () => holidays,
        })
        : jest.fn(() => new Promise(() => { }));
    Object.defineProperty(globalThis, "fetch", {
        configurable: true,
        value: fetchMock,
    });
    return fetchMock;
}
function renderCalendar(memos = []) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memos));
    return render(
    /*#__PURE__*/ React.createElement(CalendarApp, {
        todayKey: TODAY,
        userId: USER_ID,
        userEmail: "test@example.com",
        authMode: "demo",
    }));
}
function getSummaryCount(label) {
    const card = screen.getByText(label).closest("article");
    if (!card) {
        throw new Error(`「${label}」の集計カードが見つかりません。`);
    }
    const count = card.querySelector("strong");
    if (!count) {
        throw new Error(`「${label}」の件数が見つかりません。`);
    }
    return count;
}
beforeEach(() => {
    window.localStorage.clear();
    installFetchMock();
});
afterEach(() => {
    jest.restoreAllMocks();
});
describe("カレンダーのメモ", () => {
    // 追加のテスト
    it("日付を選んでメモを追加し、ローカルストレージに保存する", async () => {
        installFetchMock({
            "2026-12-14": "テスト祝日",
        });
        renderCalendar();
        await waitFor(() => {
            expect(screen.getByText("テスト祝日")).toBeInTheDocument();
        });
        fireEvent.click(screen.getByRole("button", {
            name: /2026年12月15日/,
        }));
        fireEvent.change(screen.getByLabelText(/タイトル/), {
            target: {
                value: "買い物",
            },
        });
        fireEvent.change(screen.getByLabelText("メモ"), {
            target: {
                value: "牛乳を買う",
            },
        });
        fireEvent.click(screen.getByRole("button", {
            name: "メモを追加",
        }));
        expect(screen.getByText("買い物")).toBeInTheDocument();
        expect(window.localStorage.getItem(STORAGE_KEY)).toContain("牛乳を買う");
    });
    // 編集のテスト
    it("登録済みのメモを編集する", () => {
        renderCalendar([
            {
                id: "memo-1",
                date: TODAY,
                title: "買い物",
                body: "牛乳を買う",
            },
        ]);
        fireEvent.click(screen.getByRole("button", {
            name: "買い物を編集",
        }));
        fireEvent.change(screen.getByLabelText(/タイトル/), {
            target: {
                value: "食料品の買い物",
            },
        });
        fireEvent.change(screen.getByLabelText("メモ"), {
            target: {
                value: "牛乳とパンを買う",
            },
        });
        fireEvent.click(screen.getByRole("button", {
            name: "変更を保存",
        }));
        expect(screen.getByText("食料品の買い物")).toBeInTheDocument();
        expect(screen.getByText("牛乳とパンを買う")).toBeInTheDocument();
        expect(window.localStorage.getItem(STORAGE_KEY)).toContain("牛乳とパンを買う");
    });
    // 削除のテスト
    it("確認後にメモを削除する", () => {
        const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(true);
        renderCalendar([
            {
                id: "memo-1",
                date: TODAY,
                title: "買い物",
                body: "牛乳を買う",
            },
        ]);
        fireEvent.click(screen.getByRole("button", {
            name: "買い物を削除",
        }));
        expect(confirmSpy).toHaveBeenCalled();
        expect(screen.queryByText("買い物")).not.toBeInTheDocument();
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe("[]");
    });
    // 削除キャンセルのテスト
    it("削除確認をキャンセルするとメモを保持する", () => {
        const confirmSpy = jest.spyOn(window, "confirm").mockReturnValue(false);
        renderCalendar([
            {
                id: "memo-1",
                date: TODAY,
                title: "買い物",
                body: "牛乳を買う",
            },
        ]);
        fireEvent.click(screen.getByRole("button", {
            name: "買い物を削除",
        }));
        expect(confirmSpy).toHaveBeenCalled();
        expect(screen.getByText("買い物")).toBeInTheDocument();
        expect(screen.getByText("牛乳を買う")).toBeInTheDocument();
        expect(window.localStorage.getItem(STORAGE_KEY)).toContain("牛乳を買う");
    });
    // 期限別集計のテスト
    it("予定日を期限切れ・1週間以内・それ以外に分類する", () => {
        renderCalendar([
            {
                id: "1",
                date: "2026-12-13",
                title: "期限切れ",
                body: "確認",
            },
            {
                id: "2",
                date: TODAY,
                title: "今日",
                body: "確認",
            },
            {
                id: "3",
                date: "2026-12-21",
                title: "7日後",
                body: "確認",
            },
            {
                id: "4",
                date: "2026-12-22",
                title: "8日後",
                body: "確認",
            },
            {
                id: "5",
                date: "2027-01-01",
                title: "来年",
                body: "確認",
            },
        ]);
        expect(getSummaryCount("期限を過ぎた予定")).toHaveTextContent("1");
        expect(getSummaryCount("1週間以内")).toHaveTextContent("2");
        expect(getSummaryCount("それ以外")).toHaveTextContent("2");
    });
});
