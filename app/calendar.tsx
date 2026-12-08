"use client";

import {
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";

type Memo = {
  id: string;
  date: string;
  title: string;
  body: string;
};

const STORAGE_KEY = "calendar-memos";
const STORAGE_UNAVAILABLE = "__calendar_storage_unavailable__";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
let hasLoggedStorageReadError = false;

function subscribeToMemos(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("calendar-memos-change", onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("calendar-memos-change", onStoreChange);
  };
}

function getStoredMemosSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "[]";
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

  return Array.from({ length: 42 }, (_, index) => {
    return new Date(
      month.getFullYear(),
      month.getMonth(),
      index - startDay + 1,
    );
  });
}

function CalendarArrow({ direction }: { direction: "previous" | "next" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className={`arrow-icon ${direction === "previous" ? "arrow-previous" : ""}`}
    >
      <path
        d="m9 18 6-6-6-6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MemoIcon({ type }: { type: "edit" | "delete" }) {
  return type === "edit" ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path
        d="m14 5 5 5M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CalendarApp({ todayKey }: { todayKey: string }) {
  const [viewMonth, setViewMonth] = useState(() => {
    const [year, month] = todayKey.split("-").map(Number);
    return new Date(year, month - 1, 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [storageWriteError, setStorageWriteError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const memoSnapshot = useSyncExternalStore(
    subscribeToMemos,
    getStoredMemosSnapshot,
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
      return { memos: readMemos(memoSnapshot), error: "" };
    } catch (error) {
      console.error("保存されたメモを読み取れませんでした。", error);
      return {
        memos: [] as Memo[],
        error: "保存されたメモの形式が正しくありません。データを確認してください。",
      };
    }
  }, [memoSnapshot]);
  const memos = storedMemoState.memos;
  const storageError = storageWriteError || storedMemoState.error;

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
      { overdue: 0, thisWeek: 0, later: 0 },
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
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMemos));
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

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link
          className="brand"
          href="/"
          aria-label="よりみちカレンダー ホーム"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <rect
                x="3.5"
                y="5.5"
                width="21"
                height="19"
                rx="5"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M9 3.5v4M19 3.5v4M4 11h20"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="m10.5 17 2.2 2.2 4.8-4.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>よりみちカレンダー</span>
        </Link>
        <span className="topbar-note">今日も、自分のペースで。</span>
      </header>

      <section className="page-heading" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">MY PLANNER</p>
          <h1 id="page-title">予定とメモを、ひと目で。</h1>
          <p className="page-description">
            日付をクリックして、忘れたくないことを書き留めましょう。
          </p>
        </div>
        <div className="today-chip">
          <span className="today-chip-dot" />
          {formatSelectedDate(todayKey)}
        </div>
      </section>

      {storageError && (
        <p className="storage-message" role="alert">
          {storageError}
        </p>
      )}

      <section className="summary-section" aria-label="予定の件数">
        <div className="summary-heading">
          <div>
            <h2>予定のチェック</h2>
            <p>登録したメモを予定日ごとに集計しています</p>
          </div>
          <span className="summary-total">
            合計 <strong>{memos.length}</strong> 件
          </span>
        </div>
        <div className="summary-grid">
          <article className="summary-card summary-overdue">
            <span className="summary-icon" aria-hidden="true">
              !
            </span>
            <div className="summary-copy">
              <p>期限を過ぎた予定</p>
              <strong>{counts.overdue}</strong>
              <span>件</span>
            </div>
            <span className="summary-caption">早めに確認</span>
          </article>
          <article className="summary-card summary-week">
            <span className="summary-icon" aria-hidden="true">
              7
            </span>
            <div className="summary-copy">
              <p>1週間以内</p>
              <strong>{counts.thisWeek}</strong>
              <span>件</span>
            </div>
            <span className="summary-caption">今日から7日間</span>
          </article>
          <article className="summary-card summary-later">
            <span className="summary-icon" aria-hidden="true">
              ···
            </span>
            <div className="summary-copy">
              <p>それ以外</p>
              <strong>{counts.later}</strong>
              <span>件</span>
            </div>
            <span className="summary-caption">1週間より先</span>
          </article>
        </div>
      </section>

      <div className="planner-grid">
        <section className="calendar-panel" aria-label="カレンダー">
          <div className="calendar-toolbar">
            <div>
              <p className="section-kicker">CALENDAR</p>
              <h2>{monthLabel}</h2>
            </div>
            <div className="month-controls">
              <button
                className="month-button"
                type="button"
                aria-label="前の月"
                onClick={() => changeMonth(-1)}
              >
                <CalendarArrow direction="previous" />
              </button>
              <button
                className="month-button"
                type="button"
                aria-label="次の月"
                onClick={() => changeMonth(1)}
              >
                <CalendarArrow direction="next" />
              </button>
              <button
                className="today-button"
                type="button"
                onClick={() => {
                  const [year, month, day] = todayKey.split("-").map(Number);
                  selectDate(new Date(year, month - 1, day));
                }}
              >
                今日
              </button>
            </div>
          </div>

          <div className="calendar-grid">
            {WEEKDAYS.map((weekday, index) => (
              <div
                className={`weekday ${index === 0 ? "weekday-sunday" : ""} ${index === 6 ? "weekday-saturday" : ""}`}
                key={weekday}
              >
                {weekday}
              </div>
            ))}
            {calendarDays.map((date) => {
              const dateKey = toDateKey(date);
              const isCurrentMonth =
                date.getMonth() === viewMonth.getMonth() &&
                date.getFullYear() === viewMonth.getFullYear();
              const dateMemos = memos.filter((memo) => memo.date === dateKey);
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayKey;
              const weekday = date.getDay();

              return (
                <button
                  className={[
                    "calendar-day",
                    !isCurrentMonth && "calendar-day-muted",
                    isSelected && "calendar-day-selected",
                    isToday && "calendar-day-today",
                    weekday === 0 && "calendar-day-sunday",
                    weekday === 6 && "calendar-day-saturday",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  type="button"
                  aria-label={`${formatSelectedDate(dateKey)}${dateMemos.length ? `、メモ${dateMemos.length}件` : ""}`}
                  aria-pressed={isSelected}
                  key={dateKey}
                  onClick={() => selectDate(date)}
                >
                  <span className="day-number">{date.getDate()}</span>
                  {dateMemos.length > 0 && (
                    <span
                      className="day-memo-count"
                      aria-hidden="true"
                      title={`メモ${dateMemos.length}件`}
                    >
                      <span className="day-memo-dot" />
                      {dateMemos.length}
                    </span>
                  )}
                  {isToday && <span className="today-label">TODAY</span>}
                </button>
              );
            })}
          </div>

          <div className="calendar-legend">
            <span>
              <i className="legend-dot legend-today" /> 今日
            </span>
            <span>
              <i className="legend-dot legend-memo" /> メモがある日
            </span>
            <span className="legend-hint">日付をクリックしてメモを追加</span>
          </div>
        </section>

        <aside className="day-panel" aria-label="選択した日のメモ">
          <div className="day-panel-heading">
            <div>
              <p className="section-kicker">YOUR NOTES</p>
              <h2>{formatSelectedDate(selectedDate)}</h2>
            </div>
            <span className="day-count">{selectedMemos.length}件</span>
          </div>

          <div className="memo-list">
            {selectedMemos.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">
                  <svg viewBox="0 0 48 48" fill="none">
                    <rect
                      x="9"
                      y="10"
                      width="30"
                      height="30"
                      rx="7"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <path
                      d="M17 7v7m14-7v7M10 19h28m-21 8h14m-14 6h9"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <strong>まだメモはありません</strong>
                <span>下のフォームから予定を書き留められます。</span>
              </div>
            ) : (
              selectedMemos.map((memo) => (
                <article className="memo-card" key={memo.id}>
                  <div className="memo-card-content">
                    <h3>{memo.title || "メモ"}</h3>
                    <p>{memo.body}</p>
                  </div>
                  <div className="memo-actions">
                    <button
                      className="memo-action"
                      type="button"
                      aria-label={`${memo.title || "メモ"}を編集`}
                      onClick={() => startEditing(memo)}
                    >
                      <MemoIcon type="edit" />
                    </button>
                    <button
                      className="memo-action memo-action-delete"
                      type="button"
                      aria-label={`${memo.title || "メモ"}を削除`}
                      onClick={() => deleteMemo(memo)}
                    >
                      <MemoIcon type="delete" />
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          <form className="memo-form" onSubmit={saveMemo}>
            <div className="form-heading">
              <span className="form-plus" aria-hidden="true">
                {editingId ? <MemoIcon type="edit" /> : "+"}
              </span>
              <h3>{editingId ? "メモを編集" : "新しいメモ"}</h3>
            </div>
            <label htmlFor="memo-title">タイトル <span>任意</span></label>
            <input
              id="memo-title"
              type="text"
              placeholder="例：買い物、打ち合わせ"
              maxLength={60}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <label htmlFor="memo-body">メモ</label>
            <textarea
              id="memo-body"
              placeholder="予定や忘れたくないことを書いておきましょう"
              rows={3}
              required
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            <div className="form-buttons">
              {editingId && (
                <button
                  className="cancel-button"
                  type="button"
                  onClick={resetEditor}
                >
                  キャンセル
                </button>
              )}
              <button className="save-button" type="submit">
                {editingId ? "変更を保存" : "メモを追加"}
              </button>
            </div>
          </form>
        </aside>
      </div>

      <footer className="app-footer">
        <span>小さな予定も、大切な記録。</span>
        <span>このブラウザーに自動保存されます</span>
      </footer>
    </main>
  );
}
