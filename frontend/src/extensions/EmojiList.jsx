import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { ReactRenderer } from "@tiptap/react";
import tippy from "tippy.js";

export const EmojiList = forwardRef((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const items = useMemo(() => props.items || [], [props.items]);

  const selectItem = (index) => {
    const item = items[index];
    if (item) {
      props.command({ name: item.name });
    }
  };

  useEffect(() => {
    setSelectedIndex(0);
  }, [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === "ArrowUp") {
        setSelectedIndex((selectedIndex + items.length - 1) % items.length);
        return true;
      }
      if (event.key === "ArrowDown") {
        setSelectedIndex((selectedIndex + 1) % items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  return (
    <div className="editor-suggestion-menu" role="listbox" aria-label="Emojis">
      {items.length ? (
        items.map((item, index) => (
          <button
            type="button"
            key={item.name}
            role="option"
            aria-selected={index === selectedIndex}
            className={
              "editor-suggestion-item " +
              (index === selectedIndex ? "is-selected" : "")
            }
            onClick={() => selectItem(index)}
          >
            <span className="emoji-glyph" aria-hidden="true">
              {item.emoji || `:${item.shortcodes?.[0] || item.name}:`}
            </span>
            <span className="truncate">:{item.shortcodes?.[0] || item.name}:</span>
          </button>
        ))
      ) : (
        <div className="editor-suggestion-empty">No emojis found</div>
      )}
    </div>
  );
});

export function createEmojiSuggestion() {
  return {
    items: ({ editor, query }) => {
      const q = (query || "").trim().toLowerCase();
      const list = editor.storage.emoji?.emojis || [];
      const filtered = q
        ? list.filter(
            (item) =>
              item.name?.toLowerCase().includes(q) ||
              item.shortcodes?.some((s) => s.toLowerCase().includes(q)) ||
              item.tags?.some((t) => t.toLowerCase().includes(q)),
          )
        : list.filter((item) => item.emoji);
      return filtered.filter((item) => item.emoji).slice(0, 10);
    },
    render: () => {
      let component;
      let popup;

      return {
        onStart: (props) => {
          component = new ReactRenderer(EmojiList, {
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
  };
}
