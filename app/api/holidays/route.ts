const HOLIDAYS_API_URL = "https://holidays-jp.github.io/api/v1/date.json";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const year = new URL(request.url).searchParams.get("year");

  if (!year || !/^\d{4}$/.test(year)) {
    return Response.json(
      { error: "年を4桁で指定してください。" },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(HOLIDAYS_API_URL, {
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      throw new Error(`祝日APIがHTTP ${response.status}を返しました。`);
    }

    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      throw new Error("祝日APIの応答形式が正しくありません。");
    }

    const holidays = Object.fromEntries(
      Object.entries(payload).filter(
        ([date, name]) =>
          date.startsWith(`${year}-`) &&
          DATE_PATTERN.test(date) &&
          typeof name === "string",
      ),
    );

    return Response.json(holidays);
  } catch (error) {
    console.error("祝日情報を取得できませんでした。", error);
    return Response.json(
      { error: "祝日情報を取得できませんでした。時間をおいて再度お試しください。" },
      { status: 502 },
    );
  }
}
