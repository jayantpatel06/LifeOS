import { snapshot, mergeBackup, protect, unprotect } from "./backup";
import { notesKey, dayKey, scoped } from "../contexts/sync";

const item = {
  id: "6d1c48dc-fbac-4cf3-8990-8a5374c0a97c",
  title: "Visit",
  day: "2026-12-19",
};
const data = { notes: [], day: { tasks: [item], sessions: [] } };

afterEach(() => localStorage.clear());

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
