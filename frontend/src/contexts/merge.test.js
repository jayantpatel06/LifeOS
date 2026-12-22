import { mergeChanges } from "./merge";
test("independent task fields merge", () => {
  const t = { title: "Start", done: null };
  expect(
    mergeChanges(t, { ...t, title: "Next" }, { ...t, done: "2026-12-01" }),
  ).toEqual({ title: "Next", done: "2026-12-01" });
});
test("separate rich-text block edits merge, overlapping edits keep a copy", () => {
  const base = { content: "<p>One</p><p>Two</p>" };
  const a = { content: "<p>First</p><p>Two</p>" };
  const b = { content: "<p>One</p><p>Last</p>" };
  expect(mergeChanges(base, a, b)).toEqual({
    content: "<p>First</p><p>Last</p>",
  });
  expect(
    mergeChanges(base, a, { content: "<p>Other</p><p>Two</p>" }),
  ).toBeNull();
});
