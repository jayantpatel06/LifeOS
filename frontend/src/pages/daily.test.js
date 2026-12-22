import { parseTasks, related, suggestPlan } from "./daily";
const date = new Date(2026, 11, 31, 23, 58);
test("a pasted list carries tomorrow across the year boundary", () => {
  expect(
    parseTasks("- Shop tomorrow\n2. Read today\n\nCall Sam", date),
  ).toEqual([
    { title: "Shop", day: "2027-01-01" },
    { title: "Read", day: "2026-12-31" },
    { title: "Call Sam", day: "2026-12-31" },
  ]);
  expect(parseTasks("Buy milk", date, true)[0].day).toBe("2027-01-01");
});
test("matching local notes outrank newer unrelated ones", () => {
  const result = related(
    [
      { title: "Dinner", updated_at: "2026-11-20" },
      {
        title: "Japan trip",
        content: "<p>Kyoto</p>",
        updated_at: "2025-01-01",
      },
    ],
    "Plan Kyoto trip",
  );
  expect(result[0].title).toBe("Japan trip");
});
test("local model request skips cloud and embedding models", async () => {
  const original = global.fetch;
  try {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          models: [
            { name: "example-cloud", size: 1 },
            { name: "embed", size: 1 },
            { name: "local", size: 2 },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: { content: "Read the brief" } }),
      });
    const result = await suggestPlan("Read");
    expect(result.model).toBe("local");
    expect(global.fetch.mock.calls[1][0]).toBe(
      "http://127.0.0.1:11434/api/chat",
    );
    expect(
      JSON.parse(global.fetch.mock.calls[1][1].body).messages[1].content,
    ).toBe("Read");
  } finally {
    global.fetch = original;
  }
});
