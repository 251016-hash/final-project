/** @jest-environment node */

import { GET } from "./route";

describe("GET /api/holidays", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("指定した年の祝日だけを返す", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          "2026-01-01": "元日",
          "2026-02-11": "建国記念の日",
          "2027-01-01": "元日",
          invalid: "無効な日付",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const response = await GET(
      new Request("http://localhost/api/holidays?year=2026"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      "2026-01-01": "元日",
      "2026-02-11": "建国記念の日",
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://holidays-jp.github.io/api/v1/date.json",
      { next: { revalidate: 86400 } },
    );
  });

  it("祝日APIが失敗した場合はエラー応答を返す", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 503 }));
    jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(
      new Request("http://localhost/api/holidays?year=2026"),
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toHaveProperty("error");
  });
});
