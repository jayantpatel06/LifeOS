jest.mock("../contexts/DeviceSync", () => ({ useDevice: () => ({}) }));
import { act } from "react";
import { createRoot } from "react-dom/client";
import { useNotebook } from "./notebook";

let root;
let notebook;
function Probe() {
  notebook = useNotebook();
  return null;
}

beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  root = createRoot(document.createElement("div"));
  localStorage.setItem(
    "lifeos.local.notes.v1",
    JSON.stringify([{ id: "a" }, { id: "b" }]),
  );
  await act(async () => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  localStorage.clear();
  jest.clearAllMocks();
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test("rapid edits merge only within the same note", async () => {
  act(() => {
    notebook.change("a", { title: "First" });
    notebook.change("a", { content: "One" });
    notebook.change("b", { content: "Two" });
  });
  expect(
    JSON.parse(localStorage.getItem("lifeos.local.notes.v1")),
  ).toMatchObject([
    { id: "a", title: "First", content: "One" },
    { id: "b", content: "Two" },
  ]);
});

test("a failed write retains the draft for the next edit", () => {
  const write = jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementationOnce(() => {
      throw Error("full");
    });
  act(() => notebook.change("a", { content: "Draft" }));
  expect(notebook.status).toMatch(/unsaved/);
  write.mockRestore();
  act(() => notebook.change("a", { title: "Saved" }));
  expect(notebook.status).toBe("");
  expect(localStorage.getItem("lifeos.local.notes.v1")).toContain("Draft");
});

test("another tab updates the open notebook", () => {
  const key = "lifeos.local.notes.v1";
  localStorage.setItem(key, "[]");
  act(() => window.dispatchEvent(new StorageEvent("storage", { key })));
  expect(notebook.notes).toEqual([]);
});

test("local edits survive reopening without account writes", async () => {
  localStorage.setItem(
    "lifeos.local.notes.v1",
    JSON.stringify([{ id: "a", title: "First" }]),
  );
  await act(async () => root.render(<Probe key="existing" />));
  const id = notebook.notes[0].id;
  act(() => notebook.change(id, { title: "Saved locally" }));
  await act(async () => root.render(<Probe key="reopen" />));
  expect(notebook.notes[0].title).toBe("Saved locally");
});
