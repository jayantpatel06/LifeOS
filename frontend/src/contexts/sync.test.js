import { attach, dayKey, decision, notesKey, scoped } from "./sync";

test.each([
  [null, "a", undefined, "push"],
  [null, undefined, "a", "pull"],
  [null, "a", "b", "copy"],
  [{ hash: "a" }, "a", undefined, "pull"],
  [{ hash: "a" }, undefined, "a", "push"],
  [{ hash: "a" }, "b", undefined, "copy"],
  [{ hash: "a" }, undefined, "b", "pull"],
  [{ hash: "a" }, "b", "c", "copy"],
  [{ hash: "a" }, "b", "b", "same"],
])("merge %j local %s remote %s", (base, local, remote, expected) => {
  expect(decision(base, local, remote)).toBe(expected);
});

test("only the first account inherits guest data", () => {
  localStorage.clear();
  localStorage.setItem(notesKey, '[{"title":"private"}]');
  localStorage.setItem(dayKey, '{"tasks":[{"title":"task"}],"sessions":[]}');
  attach("one");
  attach("two");
  attach("one");
  expect(localStorage.getItem(scoped(notesKey, "one"))).toContain("private");
  expect(localStorage.getItem(scoped(notesKey, "two"))).toBe("[]");
  expect(localStorage.getItem(scoped(dayKey, "two"))).not.toContain('"task"');
  expect(localStorage.getItem(notesKey)).toBeNull();
});
