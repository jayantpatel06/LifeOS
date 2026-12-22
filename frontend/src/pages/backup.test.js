import { snapshot, mergeBackup, protect, unprotect } from "./backup";
import { notesKey, dayKey, scoped } from "../contexts/sync";
import { migrateStickies } from "../contexts/stickyMigration";

const item = {
  id: "6d1c48dc-fbac-4cf3-8990-8a5374c0a97c",
  title: "Visit",
  day: "2026-12-19",
};
const data = { notes: [], day: { tasks: [item], sessions: [] } };

afterEach(() => localStorage.clear());

const oldSticky = {
  id: item.id,
  title: "Packing",
  categories: ["Sticky Notes"],
  content: "<p>Hat &amp; scarf<br>Boots</p><p>Gloves</p>",
  tags: ["tint:mint"],
  is_favorite: true,
  created_at: "2026-12-19T09:00:00Z",
  updated_at: "2026-12-19T09:00:00Z",
};

test("upgrade preserves existing cards and ignores other notebooks", () => {
  const card = { id: item.id, text: "Already edited" };
  const notes = [
    oldSticky,
    { ...oldSticky, id: crypto.randomUUID(), categories: ["Inbox"] },
  ];
  const upgraded = migrateStickies({ stickies: [card] }, notes);
  expect(upgraded.stickies).toEqual([card]);
  const deleted = { ...upgraded, stickies: [] };
  expect(migrateStickies(deleted, notes)).toBe(deleted);
});

test("old backups migrate once and new backups preserve deleted stickies", () => {
  const legacy = { notes: [oldSticky], day: data.day };
  mergeBackup(legacy, "one");
  const saved = snapshot("one");
  expect(saved.notes).toEqual([oldSticky]);
  expect(saved.day.stickies).toEqual([
    {
      id: item.id,
      text: "Packing\nHat & scarf\nBoots\nGloves",
      star: true,
      tint: "mint",
    },
  ]);
  saved.day.stickies = [];
  localStorage.setItem(scoped(dayKey, "one"), JSON.stringify(saved.day));
  mergeBackup(legacy, "one");
  expect(snapshot("one").day.stickies).toEqual([]);
  mergeBackup(saved, "two");
  expect(snapshot("two").day.stickies).toEqual([]);
  expect(snapshot(null).notes).toEqual([]);
});

test("restore is additive and stays within the selected profile", () => {
  mergeBackup(data, "me");
  mergeBackup(
    { ...data, day: { ...data.day, tasks: [{ ...item, title: "Old" }] } },
    "me",
  );
  expect(JSON.parse(localStorage.getItem(scoped(dayKey, "me"))).tasks).toEqual([
    item,
  ]);
  expect(localStorage.getItem(notesKey)).toBeNull();
});

test("invalid backups leave both stores untouched", () => {
  expect(() =>
    mergeBackup({ ...data, day: { tasks: [{}], sessions: [] } }, null),
  ).toThrow();
  expect(localStorage.length).toBe(0);
});

test("protected exports require the original password", async () => {
  const backup = await protect(data, "test-only export secret");
  expect(JSON.stringify(backup)).not.toContain("Visit");
  expect(await unprotect(backup, "test-only export secret")).toEqual(data);
  await expect(unprotect(backup, "different test secret")).rejects.toThrow();
});

test("empty and notes-only exports restore without an existing planner", () => {
  mergeBackup(snapshot(null), "empty");
  const created_at = "2026-12-19T09:00:00Z";
  const note = {
    id: item.id,
    title: item.title,
    created_at,
    updated_at: created_at,
  };
  localStorage.setItem(notesKey, JSON.stringify([note]));
  mergeBackup(snapshot(null), "copy");
  expect(snapshot("copy")).toMatchObject({
    notes: [note],
    day: { tasks: [], sessions: [] },
  });
  localStorage.setItem(
    dayKey,
    JSON.stringify({ ...data.day, timer: { minutes: 20 } }),
  );
  expect(snapshot(null).day).toEqual(data.day);
});

test("restore accepts legacy and current cloud timestamps", () => {
  const created_at = "2026-12-19T09:00:00.123Z";
  for (const updated_at of [
    created_at + ".ab123abc",
    "2026-12-19T09:00:00.123456789Z",
  ]) {
    const note = { id: item.id, title: item.title, created_at, updated_at };
    mergeBackup({ ...data, notes: [note] }, updated_at);
    expect(Date.parse(snapshot(updated_at).notes[0].updated_at)).toBe(
      Date.parse(created_at),
    );
  }
});

test("task headings and plain text stickies survive backup restore", () => {
  const lists = [{ id: crypto.randomUUID(), title: "Home" }];
  const stickies = [
    {
      id: crypto.randomUUID(),
      text: "one\ntwo",
      tint: "sky",
      star: true,
      created: 1,
    },
  ];
  const tasks = [{ ...item, listId: lists[0].id }];
  mergeBackup(
    { notes: [], day: { tasks, lists, stickies, sessions: [] } },
    null,
  );
  expect(snapshot(null)).toMatchObject({
    notes: [],
    day: { tasks, lists, stickies },
  });
});
