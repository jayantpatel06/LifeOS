import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import Suggestion from "@tiptap/suggestion";
import tippy from "tippy.js";
import {
  ChevronRightSquare,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Table2,
  Video,
} from "lucide-react";
import { SlashCommandList } from "./SlashCommandList";

export const SlashCommandPluginKey = new PluginKey("slashCommand");

export function buildSlashItems(actions = {}) {
  return [
    {
      id: "h1",
      title: "Heading 1",
      hint: "#",
      keywords: ["heading", "title", "h1"],
      icon: Heading1,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run(),
    },
    {
      id: "h2",
      title: "Heading 2",
      hint: "##",
      keywords: ["heading", "subtitle", "h2"],
      icon: Heading2,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run(),
    },
    {
      id: "h3",
      title: "Heading 3",
      hint: "###",
      keywords: ["heading", "h3"],
      icon: Heading3,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run(),
    },
    {
      id: "todo",
      title: "Checklist",
      hint: "[]",
      keywords: ["task", "todo", "checklist", "checkbox"],
      icon: ListChecks,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleTaskList().run(),
    },
    {
      id: "bullet",
      title: "Bullet list",
      hint: "-",
      keywords: ["list", "bullet", "ul"],
      icon: List,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleBulletList().run(),
    },
    {
      id: "ordered",
      title: "Numbered list",
      hint: "1.",
      keywords: ["list", "ordered", "number", "ol"],
      icon: ListOrdered,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
    },
    {
      id: "toggle",
      title: "Toggle section",
      hint: "Details",
      keywords: ["toggle", "details", "collapse", "accordion", "spoiler"],
      icon: ChevronRightSquare,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).setDetails().run(),
    },
    {
      id: "table",
      title: "Table",
      hint: "3×3",
      keywords: ["table", "grid", "columns", "rows"],
      icon: Table2,
      run: (editor, range) =>
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run(),
    },
    {
      id: "code",
      title: "Code block",
      hint: "```",
      keywords: ["code", "snippet", "pre", "syntax"],
      icon: Code2,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
    },
    {
      id: "quote",
      title: "Quote",
      hint: ">",
      keywords: ["quote", "blockquote", "callout"],
      icon: Quote,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
    },
    {
      id: "divider",
      title: "Divider",
      hint: "---",
      keywords: ["hr", "line", "divider", "separator"],
      icon: Minus,
      run: (editor, range) =>
        editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
    },
    {
      id: "math-inline",
      title: "Inline math",
      hint: "$x^2$",
      keywords: ["math", "latex", "katex", "equation", "formula"],
      icon: Sigma,
      run: (editor, range) => {
        editor.chain().focus().deleteRange(range).run();
        actions.openMath?.("inline");
      },
    },
    {
      id: "math-block",
      title: "Math block",
      hint: "$$...$$",
      keywords: ["math", "block", "latex", "equation"],
      icon: Sigma,
      run: (editor, range) => {
        editor.chain().focus().deleteRange(range).run();
        actions.openMath?.("block");
      },
    },
    {
      id: "image",
      title: "Upload image",
      keywords: ["image", "photo", "picture", "upload"],
      icon: ImageIcon,
      run: (editor, range) => {
        editor.chain().focus().deleteRange(range).run();
        actions.openImage?.();
      },
    },
    {
      id: "embed",
      title: "Embed video / post",
      hint: "YouTube / IG",
      keywords: ["youtube", "instagram", "video", "embed"],
      icon: Video,
      run: (editor, range) => {
        editor.chain().focus().deleteRange(range).run();
        actions.openEmbed?.();
      },
    },
  ];
}

export const SlashCommands = Extension.create({
  name: "slashCommands",

  addOptions() {
    return {
      actions: {},
    };
  },

  addProseMirrorPlugins() {
    const getItems = () => buildSlashItems(this.options.actions);
    return [
      Suggestion({
        editor: this.editor,
        char: "/",
        pluginKey: SlashCommandPluginKey,
        command: ({ editor, range, props }) => {
          props.run(editor, range);
        },
        items: ({ query }) => {
          const q = (query || "").trim().toLowerCase();
          const all = getItems();
          if (!q) return all;
          return all.filter(
            (item) =>
              item.title.toLowerCase().includes(q) ||
              item.keywords?.some((k) => k.includes(q)),
          );
        },
        render: () => {
          let component;
          let popup;

          return {
            onStart: (props) => {
              component = new ReactRenderer(SlashCommandList, {
                props,
                editor: props.editor,
              });
              if (!props.clientRect) return;
              popup = tippy("body", {
                getReferenceClientRect: props.clientRect,
                appendTo: () => document.body,
                content: component.element,
                showOnCreate: true,
                interactive: true,
                trigger: "manual",
                placement: "bottom-start",
                animation: "scale-subtle",
              });
            },
            onUpdate: (props) => {
              component?.updateProps(props);
              if (!props.clientRect || !popup?.[0]) return;
              popup[0].setProps({ getReferenceClientRect: props.clientRect });
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                popup?.[0]?.hide();
                return true;
              }
              return component?.ref?.onKeyDown(props) || false;
            },
            onExit: () => {
              popup?.[0]?.destroy();
              component?.destroy();
            },
          };
        },
      }),
    ];
  },
});
