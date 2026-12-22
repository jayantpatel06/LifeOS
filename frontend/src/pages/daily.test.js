import { groupTasks, parseTasks, related, suggestPlan } from "./daily";
const date = new Date(2026, 11, 31, 23, 58);
test("today keeps all pasted tasks on the current day and preserves their wording", () => {
  expect(
    parseTasks("- Shop tomorrow\n2. Read today\n\nCall Sam", date),
  ).toEqual([
    { title: "Shop tomorrow", day: "2026-12-31" },
    { title: "Read today", day: "2026-12-31" },
    { title: "Call Sam", day: "2026-12-31" },
  ]);
  expect(parseTasks("Buy milk", date)[0].day).toBe("2026-12-31");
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
    const history = [
      { role: "user", content: "What is next?" },
      { role: "assistant", content: "Open the brief." },
    ];
    const result = await suggestPlan("Read", undefined, "Use notes", history);
    expect(result.model).toBe("local");
    expect(global.fetch.mock.calls[1][0]).toBe(
      "http://127.0.0.1:11434/api/chat",
    );
    expect(
      JSON.parse(global.fetch.mock.calls[1][1].body).messages.slice(1),
    ).toEqual([...history, { role: "user", content: "Read" }]);
  } finally {
    global.fetch = original;
  }
});

test("task groups carry over unfinished tasks and preserve past completions", () => {
  const yesterday = "2026-12-30",
    today = "2026-12-31",
    tomorrow = "2027-01-01";
  const tasks = [
    { day: yesterday },
    { day: today, star: true },
    { day: tomorrow },
    { day: yesterday, done: yesterday },
    { day: today, done: today },
  ];
  expect(groupTasks(tasks, today)).toEqual({
    open: [tasks[1], tasks[0]],
    upcoming: [tasks[2]],
    done: [tasks[4], tasks[3]],
  });
  expect(groupTasks(tasks, tomorrow).open).toEqual([
    tasks[1],
    tasks[0],
    tasks[2],
  ]);
});
