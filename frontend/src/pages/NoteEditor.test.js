import { act } from "react";
import { createRoot } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { SearchAndReplace } from "../extensions/SearchReplace";
import { buildSlashItems } from "../extensions/SlashCommands";
import { NoteEditor } from "./NoteEditor";

jest.mock("is-emoji-supported", () => ({
  isEmojiSupported: () => true,
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

describe("TipTap full feature pack", () => {
  test("SearchAndReplace finds and replaces matches across document", () => {
    const editor = new Editor({
      extensions: [StarterKit, SearchAndReplace],
      content: "<p>Hello world. Hello LifeOS.</p>",
    });

    editor.commands.setSearchTerm("Hello");
    expect(editor.storage.searchAndReplace.results.length).toBe(2);

    editor.commands.setReplaceTerm("Hi");
    editor.commands.replaceCurrent();
    expect(editor.getText()).toBe("Hi world. Hello LifeOS.");

    editor.commands.replaceAll();
    expect(editor.getText()).toBe("Hi world. Hi LifeOS.");

    editor.destroy();
  });

  test("buildSlashItems exposes rich block commands", () => {
    const ids = buildSlashItems().map((item) => item.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "h1",
        "h2",
        "h3",
        "todo",
        "bullet",
        "ordered",
        "toggle",
        "table",
        "code",
        "quote",
        "divider",
        "math-inline",
        "math-block",
        "image",
        "embed",
      ]),
    );
  });

  test("NoteEditor mounts with all extensions and tracks word count", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(
          <NoteEditor
            note={{
              id: "note-1",
              title: "Test",
              content: "<h1>Plan</h1><p>Write clean notes today.</p>",
            }}
            notes={[]}
            change={jest.fn()}
            openNote={jest.fn()}
            createChild={jest.fn()}
          />,
        );
      });

      expect(container.querySelector(".writing-tools")).not.toBeNull();
      expect(container.querySelector(".editor-word-stats")?.textContent).toContain(
        "5 words",
      );
      expect(
        container.querySelector('button[title="Insert 3×3 Table"]'),
      ).not.toBeNull();
      expect(
        container.querySelector('button[title="Insert Math (LaTeX)"]'),
      ).not.toBeNull();
      expect(
        container.querySelector('button[title="Toggle Section"]'),
      ).not.toBeNull();

      act(() => {
        root.unmount();
      });
    } finally {
      container.remove();
    }
  });

  test("toolbar dropdown menus open and apply commands without update loops", async () => {
    const originalGetClientRects = Range.prototype.getClientRects;
    const originalElementGetClientRects = Element.prototype.getClientRects;
    const originalGetBoundingClientRect = Range.prototype.getBoundingClientRect;
    const emptyRect = {
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => {},
    };
    Range.prototype.getBoundingClientRect = () => emptyRect;
    Range.prototype.getClientRects = () => ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: function* () {},
    });
    Element.prototype.getClientRects = () => ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: function* () {},
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const errors = [];
    const errorSpy = jest.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args.join(" "));
    });

    try {
      await act(async () => {
        root.render(
          <NoteEditor
            note={{ id: "note-2", title: "Menu Test", content: "<p>Hello</p>" }}
            notes={[]}
            change={jest.fn()}
            openNote={jest.fn()}
            createChild={jest.fn()}
          />,
        );
      });

      for (const label of [
        "Text style & headings",
        "More formatting & blocks",
        "Text Color",
        "Highlight Color",
      ]) {
        const trigger = container.querySelector(`button[aria-label="${label}"]`);
        expect(trigger).not.toBeNull();
        await act(async () => {
          trigger.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
          );
        });
        const menu = document.body.querySelector('[role="menu"]');
        expect(menu).not.toBeNull();
        const item =
          menu.querySelector('[role="menuitem"]') || menu.querySelector("button");
        expect(item).not.toBeNull();
        await act(async () => {
          item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
        await act(async () => {
          document.body.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
          );
        });
      }

      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });

      expect(
        errors.filter((msg) => msg.includes("Maximum update depth")),
      ).toEqual([]);
    } finally {
      await act(async () => {
        root.unmount();
      });
      errorSpy.mockRestore();
      Range.prototype.getClientRects = originalGetClientRects;
      Range.prototype.getBoundingClientRect = originalGetBoundingClientRect;
      Element.prototype.getClientRects = originalElementGetClientRects;
      container.remove();
    }
  });
});
