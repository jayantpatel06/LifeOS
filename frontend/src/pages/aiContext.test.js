import {
  buildSystemInstruction,
  buildWorkspaceSnapshot,
  formatCountsSummary,
  getWorkspaceCounts,
} from "./aiContext";

const now = new Date(2026, 11, 23, 18, 55, 0);

const sampleDay = {
  lists: [{ id: "work", title: "Work" }],
  tasks: [
    { id: "t1", title: "Ship release", day: "2026-12-23", star: true, listId: "work" },
    { id: "t2", title: "Pay rent", day: "2026-12-21" },
    { id: "t3", title: "Book flights", day: "2026-12-24" },
    { id: "t4", title: "Morning standup", day: "2026-12-23", done: "2026-12-23" },
  ],
  planner: [
    { id: "r1", type: "Reminder", title: "Call dentist", day: "2026-12-23", time: "10:30" },
    { id: "r2", type: "Reminder", title: "Team sync", day: "2026-12-23", time: "20:00" },
    { id: "h1", type: "Habit", title: "Read 20 pages", day: "2026-12-23", days: ["2026-12-22"] },
    { id: "h2", type: "Habit", title: "Meditate", day: "2026-12-23", days: ["2026-12-22", "2026-12-23"] },
    {
      id: "p1",
      type: "Project",
      title: "Launch portfolio",
      day: "2026-12-20",
      steps: [
        { title: "Buy domain", done: true },
        { title: "Deploy site", done: false },
      ],
    },
  ],
  stickies: [{ id: "s1", text: "Gate code 4821", tint: "butter", star: true }],
  sessions: [{ id: "f1", day: "2026-12-23", minutes: 45 }],
  timer: { title: "Ship release", duration: 1500, end: now.getTime() + 600000 },
};

const sampleNotes = [
  {
    id: "n-empty",
    title: "",
    content: "<p></p>",
    updated_at: "2026-12-23T10:00:00.000Z",
  },
  {
    id: "n1",
    title: "Q1 Roadmap",
    content: "<p>Finalize hiring plan and launch v2.</p>",
    categories: ["Work"],
    tags: ["planning"],
    updated_at: "2026-12-22T10:00:00.000Z",
  },
];

test("builds complete workspace snapshot with live date/time and all data types", () => {
  const snapshot = buildWorkspaceSnapshot({
    day: sampleDay,
    notes: sampleNotes,
    question: "What do I have to do today?",
    now,
  });

  expect(snapshot.text).toContain("Wednesday, December 23, 2026");
  expect(snapshot.text).toContain("6:55 PM");
  expect(snapshot.text).toContain("2026-12-23");
  expect(snapshot.text).toContain("Ship release");
  expect(snapshot.text).toContain("[List: Work]");
  expect(snapshot.text).toContain("Pay rent");
  expect(snapshot.text).toContain("Overdue by 2 days");
  expect(snapshot.text).toContain("Book flights");
  expect(snapshot.text).toContain("Tomorrow (2026-12-24)");
  expect(snapshot.text).toContain("Morning standup");
  expect(snapshot.text).toContain("Call dentist");
  expect(snapshot.text).toContain("10:30 AM");
  expect(snapshot.text).toContain("[EARLIER TODAY]");
  expect(snapshot.text).toContain("Team sync");
  expect(snapshot.text).toContain("8:00 PM");
  expect(snapshot.text).toContain("Read 20 pages");
  expect(snapshot.text).toContain("Not done yet today");
  expect(snapshot.text).toContain("Meditate");
  expect(snapshot.text).toContain("Done today");
  expect(snapshot.text).toContain("Launch portfolio");
  expect(snapshot.text).toContain("[x] Buy domain");
  expect(snapshot.text).toContain("[ ] Deploy site");
  expect(snapshot.text).toContain("Gate code 4821");
  expect(snapshot.text).toContain("[Pinned]");
  expect(snapshot.text).toContain("45 min today");
  expect(snapshot.text).toContain("10:00 remaining");
  // Empty untitled note must be excluded; non-empty note still appears in index.
  expect(snapshot.text).toContain("Q1 Roadmap");
  expect(snapshot.matchedNotes).toHaveLength(0);
  expect(snapshot.counts).toEqual({
    openTasks: 3,
    reminders: 2,
    habits: 2,
    projects: 1,
    stickies: 1,
    notes: 1,
  });
});

test("counts summary formats singular and plural labels cleanly", () => {
  expect(formatCountsSummary(getWorkspaceCounts(sampleDay, sampleNotes))).toBe(
    "3 tasks · 2 reminders · 2 habits · 1 project · 1 sticky · 1 note",
  );
  expect(formatCountsSummary(getWorkspaceCounts(null, []))).toBe(
    "Workspace empty",
  );
});

test("system instruction wraps full snapshot clearly for Ask mode", () => {
  const snapshot = buildWorkspaceSnapshot({
    day: sampleDay,
    notes: sampleNotes,
    question: "What is my day?",
    now,
  });
  const sys = buildSystemInstruction("Ask", snapshot.text);
  expect(sys).toContain("<lifeos_workspace>");
  expect(sys).toContain("Ship release");
  expect(sys).toContain("Never say you only have access to notes");
});

test("huge notes never crowd out live date/time or tasks", () => {
  const hugeNotes = Array.from({ length: 12 }, (_, i) => ({
    id: "big-" + i,
    title: "Big note " + i,
    content: "<p>" + "alpha beta gamma ".repeat(400) + "</p>",
    updated_at: "2026-12-23T10:00:00.000Z",
  }));
  const snapshot = buildWorkspaceSnapshot({
    day: sampleDay,
    notes: hugeNotes,
    question: "alpha beta",
    now,
    maxChars: 5000,
  });
  expect(snapshot.text.length).toBeLessThanOrEqual(5000);
  expect(snapshot.text).toContain("Wednesday, December 23, 2026");
  expect(snapshot.text).toContain("Ship release");
  expect(snapshot.text).toContain("Call dentist");
});
