import { forwardRef, useEffect, useImperativeHandle, useState } from "react";

const EMPTY_ITEMS = [];

export const SlashCommandList = forwardRef((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const items = props.items ?? EMPTY_ITEMS;

  const selectItem = (index) => {
    const item = items[index];
    if (item) {
      props.command(item);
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
      if (event.key === "Enter") {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  return (
    <div
      className="editor-suggestion-menu slash-menu"
      role="listbox"
      aria-label="Insert block"
    >
      {items.length ? (
        items.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.id}
              role="option"
              aria-selected={index === selectedIndex}
              className={
                "editor-suggestion-item " +
                (index === selectedIndex ? "is-selected" : "")
              }
              onClick={() => selectItem(index)}
            >
              {Icon && <Icon className="w-4 h-4 shrink-0 opacity-80" />}
              <span className="flex-1 truncate font-medium">{item.title}</span>
              {item.hint && (
                <span className="text-[11px] opacity-60 shrink-0">
                  {item.hint}
                </span>
              )}
            </button>
          );
        })
      ) : (
        <div className="editor-suggestion-empty">No matching blocks</div>
      )}
    </div>
  );
});
