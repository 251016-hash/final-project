"use client";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import SignOutButton from "./sign-out";
type Memo = {
  id: string;
  date: string;
  title: string;
  body: string;
};
type HolidayMap = Record<string, string>;
const STORAGE_KEY = "calendar-memos";
const STORAGE_UNAVAILABLE = "__calendar_storage_unavailable__";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
let hasLoggedStorageReadError = false;
function subscribeToMemos(
  storageKey: string,
  onStoreChange: () => void,
) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener("calendar-memos-change", onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("calendar-memos-change", onStoreChange);
  };
}
function getStoredMemosSnapshot(storageKey: string) {
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch (error) {
    if (!hasLoggedStorageReadError) {
      console.error("カレンダーのメモを読み込めませんでした。", error);
      hasLoggedStorageReadError = true;
    }
    return STORAGE_UNAVAILABLE;
  }
}
function getServerMemosSnapshot() {
  return "[]";
}
function isHolidayMap(value: unknown): value is HolidayMap {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([date, name]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) && typeof name === "string",
    )
  );
}
function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function readMemos(value: string): Memo[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error("保存されたメモの形式が正しくありません。");
  }
  return parsed.map((item: unknown) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("id" in item) ||
      !("date" in item) ||
      !("title" in item) ||
      !("body" in item) ||
      typeof item.id !== "string" ||
      typeof item.date !== "string" ||
      typeof item.title !== "string" ||
      typeof item.body !== "string"
    ) {
      throw new Error("保存されたメモに読み取れないデータがあります。");
    }
    return {
      id: item.id,
      date: item.date,
      title: item.title,
      body: item.body,
    };
  });
}
function formatSelectedDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
}
function makeCalendarDays(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const startDay = firstDay.getDay();
  return Array.from(
    {
      length: 42,
    },
    (_, index) => {
      return new Date(
        month.getFullYear(),
        month.getMonth(),
        index - startDay + 1,
      );
    },
  );
}
function CalendarArrow({ direction }: { direction: "previous" | "next" }) {
  return /*#__PURE__*/ React.createElement(
    "svg",
    {
      "aria-hidden": "true",
      viewBox: "0 0 24 24",
      fill: "none",
      className: `arrow-icon ${direction === "previous" ? "arrow-previous" : ""}`,
    },
    /*#__PURE__*/ React.createElement("path", {
      d: "m9 18 6-6-6-6",
      stroke: "currentColor",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    }),
  );
}
function MemoIcon({ type }: { type: "edit" | "delete" }) {
  return type === "edit"
    ? /*#__PURE__*/ React.createElement(
        "svg",
        {
          "aria-hidden": "true",
          viewBox: "0 0 24 24",
          fill: "none",
        },
        /*#__PURE__*/ React.createElement("path", {
          d: "m14 5 5 5M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z",
          stroke: "currentColor",
          strokeWidth: "1.7",
          strokeLinecap: "round",
          strokeLinejoin: "round",
        }),
      )
    : /*#__PURE__*/ React.createElement(
        "svg",
        {
          "aria-hidden": "true",
          viewBox: "0 0 24 24",
          fill: "none",
        },
        /*#__PURE__*/ React.createElement("path", {
          d: "M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3",
          stroke: "currentColor",
          strokeWidth: "1.7",
          strokeLinecap: "round",
          strokeLinejoin: "round",
        }),
      );
}
export default function CalendarApp({
  todayKey,
  userId,
  userEmail,
  authMode,
}: {
  todayKey: string;
  userId: string;
  userEmail: string;
  authMode: "supabase" | "demo";
}) {
  const [viewMonth, setViewMonth] = useState(() => {
    const [year, month] = todayKey.split("-").map(Number);
    return new Date(year, month - 1, 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [storageWriteError, setStorageWriteError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [holidays, setHolidays] = useState<HolidayMap>({});
  const [holidayError, setHolidayError] = useState("");
  const storageKey = `${STORAGE_KEY}:${userId}`;
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      subscribeToMemos(storageKey, onStoreChange),
    [storageKey],
  );
  const getSnapshot = useCallback(
    () => getStoredMemosSnapshot(storageKey),
    [storageKey],
  );
  const memoSnapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerMemosSnapshot,
  );
  const storedMemoState = useMemo(() => {
    if (memoSnapshot === STORAGE_UNAVAILABLE) {
      return {
        memos: [] as Memo[],
        error:
          "保存済みのメモを読み込めませんでした。この画面での変更は保存されません。",
      };
    }
    try {
      return {
        memos: readMemos(memoSnapshot),
        error: "",
      };
    } catch (error) {
      console.error("保存されたメモを読み取れませんでした。", error);
      return {
        memos: [] as Memo[],
        error:
          "保存されたメモの形式が正しくありません。データを確認してください。",
      };
    }
  }, [memoSnapshot]);
  const memos = storedMemoState.memos;
  const storageError = storageWriteError || storedMemoState.error;
  const calendarYear = viewMonth.getFullYear();
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function loadHolidays() {
      try {
        const response = await fetch(`/api/holidays?year=${calendarYear}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`祝日APIがHTTP ${response.status}を返しました。`);
        }
        const payload: unknown = await response.json();
        if (!isHolidayMap(payload)) {
          throw new Error("祝日APIの応答形式が正しくありません。");
        }
        if (active) {
          setHolidays(payload);
          setHolidayError("");
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        console.error("祝日情報を取得できませんでした。", error);
        if (active) {
          setHolidays({});
          setHolidayError(
            "祝日情報を取得できませんでした。時間をおいて再度お試しください。",
          );
        }
      }
    }
    void loadHolidays();
    return () => {
      active = false;
      controller.abort();
    };
  }, [calendarYear]);
  const calendarDays = useMemo(() => makeCalendarDays(viewMonth), [viewMonth]);
  const selectedMemos = useMemo(
    () => memos.filter((memo) => memo.date === selectedDate),
    [memos, selectedDate],
  );
  const counts = useMemo(() => {
    const [year, month, day] = todayKey.split("-").map(Number);
    const weekLater = toDateKey(new Date(year, month - 1, day + 7));
    return memos.reduce(
      (result, memo) => {
        if (memo.date < todayKey) {
          result.overdue += 1;
        } else if (memo.date <= weekLater) {
          result.thisWeek += 1;
        } else {
          result.later += 1;
        }
        return result;
      },
      {
        overdue: 0,
        thisWeek: 0,
        later: 0,
      },
    );
  }, [memos, todayKey]);
  function changeMonth(amount: number) {
    setViewMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  }
  function selectDate(date: Date) {
    setSelectedDate(toDateKey(date));
    if (
      date.getFullYear() !== viewMonth.getFullYear() ||
      date.getMonth() !== viewMonth.getMonth()
    ) {
      setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
    resetEditor();
  }
  function resetEditor() {
    setEditingId(null);
    setTitle("");
    setBody("");
  }
  function persistMemos(nextMemos: Memo[]) {
    if (storedMemoState.error) {
      setStorageWriteError(storedMemoState.error);
      return false;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextMemos));
      window.dispatchEvent(new Event("calendar-memos-change"));
      setStorageWriteError("");
      return true;
    } catch (error) {
      console.error("カレンダーのメモを保存できませんでした。", error);
      setStorageWriteError(
        "メモを保存できませんでした。ブラウザーの空き容量をご確認ください。",
      );
      return false;
    }
  }
  function saveMemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedBody = body.trim();
    if (!trimmedBody) {
      return;
    }
    if (editingId) {
      const updatedMemos = memos.map((memo) =>
        memo.id === editingId
          ? {
              ...memo,
              title: title.trim(),
              body: trimmedBody,
            }
          : memo,
      );
      if (!persistMemos(updatedMemos)) {
        return;
      }
    } else {
      const updatedMemos = [
        ...memos,
        {
          id: crypto.randomUUID(),
          date: selectedDate,
          title: title.trim(),
          body: trimmedBody,
        },
      ];
      if (!persistMemos(updatedMemos)) {
        return;
      }
    }
    resetEditor();
  }
  function startEditing(memo: Memo) {
    setEditingId(memo.id);
    setTitle(memo.title);
    setBody(memo.body);
  }
  function deleteMemo(memo: Memo) {
    const label = memo.title || memo.body.split("\n")[0];
    if (!window.confirm(`「${label}」を削除しますか？`)) {
      return;
    }
    if (!persistMemos(memos.filter((item) => item.id !== memo.id))) {
      return;
    }
    if (editingId === memo.id) {
      resetEditor();
    }
  }
  const monthLabel = viewMonth.toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "long",
  });
  return /*#__PURE__*/ React.createElement(
    "main",
    {
      className: "app-shell",
    },
    /*#__PURE__*/ React.createElement(
      "header",
      {
        className: "topbar",
      },
      /*#__PURE__*/ React.createElement(
        Link,
        {
          className: "brand",
          href: "/",
          "aria-label": "TODOカレンダー ホーム",
        },
        /*#__PURE__*/ React.createElement(
          "span",
          {
            className: "brand-mark",
            "aria-hidden": "true",
          },
          /*#__PURE__*/ React.createElement(
            "svg",
            {
              viewBox: "0 0 28 28",
              fill: "none",
            },
            /*#__PURE__*/ React.createElement("rect", {
              x: "3.5",
              y: "5.5",
              width: "21",
              height: "19",
              rx: "5",
              stroke: "currentColor",
              strokeWidth: "1.8",
            }),
            /*#__PURE__*/ React.createElement("path", {
              d: "M9 3.5v4M19 3.5v4M4 11h20",
              stroke: "currentColor",
              strokeWidth: "1.8",
              strokeLinecap: "round",
            }),
            /*#__PURE__*/ React.createElement("path", {
              d: "m10.5 17 2.2 2.2 4.8-4.8",
              stroke: "currentColor",
              strokeWidth: "1.8",
              strokeLinecap: "round",
              strokeLinejoin: "round",
            }),
          ),
        ),
        /*#__PURE__*/ React.createElement("span", null, "TODOカレンダー"),
      ),
      /*#__PURE__*/ React.createElement(
        "div",
        {
          className: "account-controls",
        },
        /*#__PURE__*/ React.createElement(
          "span",
          {
            className: "account-email",
            title: userEmail,
          },
          userEmail,
        ),
        /*#__PURE__*/ React.createElement(SignOutButton, { authMode }),
      ),
    ),
    /*#__PURE__*/ React.createElement(
      "section",
      {
        className: "page-heading",
        "aria-labelledby": "page-title",
      },
      /*#__PURE__*/ React.createElement(
        "div",
        null,
        /*#__PURE__*/ React.createElement(
          "p",
          {
            className: "eyebrow",
          },
          "MY PLANNER",
        ),
        /*#__PURE__*/ React.createElement(
          "h1",
          {
            id: "page-title",
          },
          "TODOカレンダー",
        ),
      ),
      /*#__PURE__*/ React.createElement(
        "div",
        {
          className: "today-chip",
        },
        /*#__PURE__*/ React.createElement("span", {
          className: "today-chip-dot",
        }),
        formatSelectedDate(todayKey),
      ),
    ),
    storageError &&
      /*#__PURE__*/ React.createElement(
        "p",
        {
          className: "storage-message",
          role: "alert",
        },
        storageError,
      ),
    /*#__PURE__*/ React.createElement(
      "section",
      {
        className: "summary-section",
        "aria-label": "予定の件数",
      },
      /*#__PURE__*/ React.createElement(
        "div",
        {
          className: "summary-heading",
        },
        /*#__PURE__*/ React.createElement(
          "div",
          null,
          /*#__PURE__*/ React.createElement("h2", null, "予定のチェック"),
        ),
        /*#__PURE__*/ React.createElement(
          "span",
          {
            className: "summary-total",
          },
          "合計 ",
          /*#__PURE__*/ React.createElement("strong", null, memos.length),
          " 件",
        ),
      ),
      /*#__PURE__*/ React.createElement(
        "div",
        {
          className: "summary-grid",
        },
        /*#__PURE__*/ React.createElement(
          "article",
          {
            className: "summary-card summary-overdue",
          },
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "summary-icon",
              "aria-hidden": "true",
            },
            "!",
          ),
          /*#__PURE__*/ React.createElement(
            "div",
            {
              className: "summary-copy",
            },
            /*#__PURE__*/ React.createElement("p", null, "期限を過ぎた予定"),
            /*#__PURE__*/ React.createElement("strong", null, counts.overdue),
            /*#__PURE__*/ React.createElement("span", null, "件"),
          ),
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "summary-caption",
            },
            "早めに確認",
          ),
        ),
        /*#__PURE__*/ React.createElement(
          "article",
          {
            className: "summary-card summary-week",
          },
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "summary-icon",
              "aria-hidden": "true",
            },
            "7",
          ),
          /*#__PURE__*/ React.createElement(
            "div",
            {
              className: "summary-copy",
            },
            /*#__PURE__*/ React.createElement("p", null, "1週間以内"),
            /*#__PURE__*/ React.createElement("strong", null, counts.thisWeek),
            /*#__PURE__*/ React.createElement("span", null, "件"),
          ),
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "summary-caption",
            },
            "今日から7日間",
          ),
        ),
        /*#__PURE__*/ React.createElement(
          "article",
          {
            className: "summary-card summary-later",
          },
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "summary-icon",
              "aria-hidden": "true",
            },
            "···",
          ),
          /*#__PURE__*/ React.createElement(
            "div",
            {
              className: "summary-copy",
            },
            /*#__PURE__*/ React.createElement("p", null, "それ以外"),
            /*#__PURE__*/ React.createElement("strong", null, counts.later),
            /*#__PURE__*/ React.createElement("span", null, "件"),
          ),
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "summary-caption",
            },
            "1週間より先",
          ),
        ),
      ),
    ),
    /*#__PURE__*/ React.createElement(
      "div",
      {
        className: "planner-grid",
      },
      /*#__PURE__*/ React.createElement(
        "section",
        {
          className: "calendar-panel",
          "aria-label": "カレンダー",
        },
        /*#__PURE__*/ React.createElement(
          "div",
          {
            className: "calendar-toolbar",
          },
          /*#__PURE__*/ React.createElement(
            "div",
            null,
            /*#__PURE__*/ React.createElement(
              "p",
              {
                className: "section-kicker",
              },
              "CALENDAR",
            ),
            /*#__PURE__*/ React.createElement("h2", null, monthLabel),
          ),
          /*#__PURE__*/ React.createElement(
            "div",
            {
              className: "month-controls",
            },
            /*#__PURE__*/ React.createElement(
              "button",
              {
                className: "month-button",
                type: "button",
                "aria-label": "前の月",
                onClick: () => changeMonth(-1),
              },
              /*#__PURE__*/ React.createElement(CalendarArrow, {
                direction: "previous",
              }),
            ),
            /*#__PURE__*/ React.createElement(
              "button",
              {
                className: "month-button",
                type: "button",
                "aria-label": "次の月",
                onClick: () => changeMonth(1),
              },
              /*#__PURE__*/ React.createElement(CalendarArrow, {
                direction: "next",
              }),
            ),
            /*#__PURE__*/ React.createElement(
              "button",
              {
                className: "today-button",
                type: "button",
                onClick: () => {
                  const [year, month, day] = todayKey.split("-").map(Number);
                  selectDate(new Date(year, month - 1, day));
                },
              },
              "今日",
            ),
          ),
        ),
        holidayError &&
          /*#__PURE__*/ React.createElement(
            "p",
            {
              className: "holiday-error",
              role: "alert",
            },
            holidayError,
          ),
        /*#__PURE__*/ React.createElement(
          "div",
          {
            className: "calendar-grid",
          },
          WEEKDAYS.map((weekday, index) =>
            /*#__PURE__*/ React.createElement(
              "div",
              {
                className: `weekday ${index === 0 ? "weekday-sunday" : ""} ${index === 6 ? "weekday-saturday" : ""}`,
                key: weekday,
              },
              weekday,
            ),
          ),
          calendarDays.map((date) => {
            const dateKey = toDateKey(date);
            const isCurrentMonth =
              date.getMonth() === viewMonth.getMonth() &&
              date.getFullYear() === viewMonth.getFullYear();
            const dateMemos = memos.filter((memo) => memo.date === dateKey);
            const isSelected = dateKey === selectedDate;
            const isToday = dateKey === todayKey;
            const weekday = date.getDay();
            return /*#__PURE__*/ React.createElement(
              "button",
              {
                className: [
                  "calendar-day",
                  !isCurrentMonth && "calendar-day-muted",
                  isSelected && "calendar-day-selected",
                  isToday && "calendar-day-today",
                  holidays[dateKey] && "calendar-day-holiday",
                  weekday === 0 && "calendar-day-sunday",
                  weekday === 6 && "calendar-day-saturday",
                ]
                  .filter(Boolean)
                  .join(" "),
                type: "button",
                "aria-label": `${formatSelectedDate(dateKey)}${holidays[dateKey] ? `、祝日${holidays[dateKey]}` : ""}${dateMemos.length ? `、メモ${dateMemos.length}件` : ""}`,
                "aria-pressed": isSelected,
                key: dateKey,
                onClick: () => selectDate(date),
              },
              /*#__PURE__*/ React.createElement(
                "span",
                {
                  className: "day-number",
                },
                date.getDate(),
              ),
              holidays[dateKey] &&
                /*#__PURE__*/ React.createElement(
                  "span",
                  {
                    className: "day-holiday-label",
                  },
                  holidays[dateKey],
                ),
              dateMemos.length > 0 &&
                /*#__PURE__*/ React.createElement(
                  "span",
                  {
                    className: "day-memo-count",
                    "aria-hidden": "true",
                    title: `メモ${dateMemos.length}件`,
                  },
                  /*#__PURE__*/ React.createElement("span", {
                    className: "day-memo-dot",
                  }),
                  dateMemos.length,
                ),
              isToday &&
                /*#__PURE__*/ React.createElement(
                  "span",
                  {
                    className: "today-label",
                  },
                  "TODAY",
                ),
            );
          }),
        ),
        /*#__PURE__*/ React.createElement(
          "div",
          {
            className: "calendar-legend",
          },
          /*#__PURE__*/ React.createElement(
            "span",
            null,
            /*#__PURE__*/ React.createElement("i", {
              className: "legend-dot legend-today",
            }),
            " 今日",
          ),
          /*#__PURE__*/ React.createElement(
            "span",
            null,
            /*#__PURE__*/ React.createElement("i", {
              className: "legend-dot legend-memo",
            }),
            " メモがある日",
          ),
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "legend-hint",
            },
            "日付をクリックしてメモを追加",
          ),
        ),
      ),
      /*#__PURE__*/ React.createElement(
        "aside",
        {
          className: "day-panel",
          "aria-label": "選択した日のメモ",
        },
        /*#__PURE__*/ React.createElement(
          "div",
          {
            className: "day-panel-heading",
          },
          /*#__PURE__*/ React.createElement(
            "div",
            null,
            /*#__PURE__*/ React.createElement(
              "p",
              {
                className: "section-kicker",
              },
              "YOUR NOTES",
            ),
            /*#__PURE__*/ React.createElement(
              "h2",
              null,
              formatSelectedDate(selectedDate),
            ),
            holidays[selectedDate] &&
              /*#__PURE__*/ React.createElement(
                "p",
                {
                  className: "selected-holiday",
                },
                "祝日・",
                holidays[selectedDate],
              ),
          ),
          /*#__PURE__*/ React.createElement(
            "span",
            {
              className: "day-count",
            },
            selectedMemos.length,
            "件",
          ),
        ),
        /*#__PURE__*/ React.createElement(
          "div",
          {
            className: "memo-list",
          },
          selectedMemos.length === 0
            ? /*#__PURE__*/ React.createElement(
                "div",
                {
                  className: "empty-state",
                },
                /*#__PURE__*/ React.createElement(
                  "span",
                  {
                    className: "empty-icon",
                    "aria-hidden": "true",
                  },
                  /*#__PURE__*/ React.createElement(
                    "svg",
                    {
                      viewBox: "0 0 48 48",
                      fill: "none",
                    },
                    /*#__PURE__*/ React.createElement("rect", {
                      x: "9",
                      y: "10",
                      width: "30",
                      height: "30",
                      rx: "7",
                      stroke: "currentColor",
                      strokeWidth: "1.7",
                    }),
                    /*#__PURE__*/ React.createElement("path", {
                      d: "M17 7v7m14-7v7M10 19h28m-21 8h14m-14 6h9",
                      stroke: "currentColor",
                      strokeWidth: "1.7",
                      strokeLinecap: "round",
                    }),
                  ),
                ),
                /*#__PURE__*/ React.createElement(
                  "strong",
                  null,
                  "まだメモはありません",
                ),
                /*#__PURE__*/ React.createElement(
                  "span",
                  null,
                  "下のフォームから予定を書き留められます。",
                ),
              )
            : selectedMemos.map((memo) =>
                /*#__PURE__*/ React.createElement(
                  "article",
                  {
                    className: "memo-card",
                    key: memo.id,
                  },
                  /*#__PURE__*/ React.createElement(
                    "div",
                    {
                      className: "memo-card-content",
                    },
                    /*#__PURE__*/ React.createElement(
                      "h3",
                      null,
                      memo.title || "メモ",
                    ),
                    /*#__PURE__*/ React.createElement("p", null, memo.body),
                  ),
                  /*#__PURE__*/ React.createElement(
                    "div",
                    {
                      className: "memo-actions",
                    },
                    /*#__PURE__*/ React.createElement(
                      "button",
                      {
                        className: "memo-action",
                        type: "button",
                        "aria-label": `${memo.title || "メモ"}を編集`,
                        onClick: () => startEditing(memo),
                      },
                      /*#__PURE__*/ React.createElement(MemoIcon, {
                        type: "edit",
                      }),
                    ),
                    /*#__PURE__*/ React.createElement(
                      "button",
                      {
                        className: "memo-action memo-action-delete",
                        type: "button",
                        "aria-label": `${memo.title || "メモ"}を削除`,
                        onClick: () => deleteMemo(memo),
                      },
                      /*#__PURE__*/ React.createElement(MemoIcon, {
                        type: "delete",
                      }),
                    ),
                  ),
                ),
              ),
        ),
        /*#__PURE__*/ React.createElement(
          "form",
          {
            className: "memo-form",
            onSubmit: saveMemo,
          },
          /*#__PURE__*/ React.createElement(
            "div",
            {
              className: "form-heading",
            },
            /*#__PURE__*/ React.createElement(
              "span",
              {
                className: "form-plus",
                "aria-hidden": "true",
              },
              editingId
                ? /*#__PURE__*/ React.createElement(MemoIcon, {
                    type: "edit",
                  })
                : "+",
            ),
            /*#__PURE__*/ React.createElement(
              "h3",
              null,
              editingId ? "メモを編集" : "新しいメモ",
            ),
          ),
          /*#__PURE__*/ React.createElement(
            "label",
            {
              htmlFor: "memo-title",
            },
            "タイトル ",
            /*#__PURE__*/ React.createElement("span", null, "任意"),
          ),
          /*#__PURE__*/ React.createElement("input", {
            id: "memo-title",
            type: "text",
            placeholder: "例：買い物、打ち合わせ",
            maxLength: 60,
            value: title,
            onChange: (event: ChangeEvent<HTMLInputElement>) =>
              setTitle(event.target.value),
          }),
          /*#__PURE__*/ React.createElement(
            "label",
            {
              htmlFor: "memo-body",
            },
            "メモ",
          ),
          /*#__PURE__*/ React.createElement("textarea", {
            id: "memo-body",
            placeholder: "予定や忘れたくないことを書いておきましょう",
            rows: 3,
            required: true,
            value: body,
            onChange: (event: ChangeEvent<HTMLTextAreaElement>) =>
              setBody(event.target.value),
          }),
          /*#__PURE__*/ React.createElement(
            "div",
            {
              className: "form-buttons",
            },
            editingId &&
              /*#__PURE__*/ React.createElement(
                "button",
                {
                  className: "cancel-button",
                  type: "button",
                  onClick: resetEditor,
                },
                "キャンセル",
              ),
            /*#__PURE__*/ React.createElement(
              "button",
              {
                className: "save-button",
                type: "submit",
              },
              editingId ? "変更を保存" : "メモを追加",
            ),
          ),
        ),
      ),
    ),
  );
}
