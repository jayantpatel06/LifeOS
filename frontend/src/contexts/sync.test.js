import {
  reconcile,
  preference,
  attach,
  dayKey,
  decision,
  notesKey,
  scoped,
} from "./sync";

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

jest.mock("./storage", () => ({
  ...jest.requireActual("./storage"),
  getKey: jest.fn(),
}));
test("task lists sync with tasks, independently of sticky notes", async () => {
  const { getKey } = require("./storage");
  const { encrypt, derive } = require("./crypto");
  localStorage.clear();
  const id = "test";
  const vault = await derive("test sync password", "test");
  getKey.mockResolvedValue(vault);
  const remote = {
    owner: id,
    check: await encrypt(vault, "lifeos-check:" + id, id),
    tasks: [],
    lists: [],
    stickies: [],
  };
  const api = {
    get: async () => ({ data: remote }),
    put: async (path, { box }) => {
      const [, , kind, key] = path.split("/");
      remote[kind].push({ id: key, box, version: "v1" });
      return { data: { version: "v1" } };
    },
  };
  const sync = () =>
    reconcile(api, id, new AbortController().signal, () => true);
  const day = {
    tasks: [{ id: "t", title: "Laundry", listId: "l", day: "2026-12-19" }],
    sessions: [],
    lists: [{ id: "l", title: "Home" }],
    stickies: [{ id: "s", text: "a\nb" }],
  };
  localStorage.setItem(dayKey, JSON.stringify(day));
  attach(id);
  localStorage.setItem(preference(id) + ".kinds", "tasks");
  await sync();
  expect(remote.stickies).toHaveLength(0);
  expect(remote.lists).toHaveLength(1);
  localStorage.setItem(preference(id) + ".kinds", "tasks,stickies");
  await sync();
  expect(remote.stickies).toHaveLength(1);
  localStorage.clear();
  attach(id);
  localStorage.setItem(preference(id) + ".kinds", "tasks,stickies");
  await sync();
  expect(JSON.parse(localStorage.getItem(scoped(dayKey, id)))).toMatchObject(
    day,
  );
});
