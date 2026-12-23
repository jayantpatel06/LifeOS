import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { FileText, Plus } from 'lucide-react';

export const MentionList = forwardRef((props, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0);

    const selectItem = async index => {
        const item = props.items[index];
        if (item) {
            if (item.isNew && props.editor.options.editorProps.createNoteHandler) {
                // Optimistically show creating state if needed, but it should be fast
                const newNote = await props.editor.options.editorProps.createNoteHandler(item.title);
                if (newNote) {
                    props.command({ id: newNote.id, label: newNote.title });
                }
            } else {
                props.command({ id: item.id, label: item.title });
            }
        }
    };

    const upHandler = () => {
        setSelectedIndex((selectedIndex + props.items.length - 1) % props.items.length);
    };

    const downHandler = () => {
        setSelectedIndex((selectedIndex + 1) % props.items.length);
    };

    const enterHandler = () => {
        selectItem(selectedIndex);
    };

    useEffect(() => setSelectedIndex(0), [props.items]);

    useImperativeHandle(ref, () => ({
        onKeyDown: ({ event }) => {
            if (event.key === 'ArrowUp') {
                upHandler();
                return true;
            }
            if (event.key === 'ArrowDown') {
                downHandler();
                return true;
            }
            if (event.key === 'Enter') {
                enterHandler();
                return true;
            }
            return false;
        },
    }));

    return (
        <div
            className="editor-suggestion-menu"
            role="listbox"
            aria-label="Link a note"
        >
            {props.items.length ? (
                props.items.map((item, index) => (
                    <button
                        type="button"
                        role="option"
                        aria-selected={index === selectedIndex}
                        className={
                            'editor-suggestion-item ' +
                            (index === selectedIndex ? 'is-selected' : '')
                        }
                        key={item.id}
                        onClick={() => selectItem(index)}
                    >
                        {item.isNew ? (
                            <Plus className="w-4 h-4 shrink-0 text-[color:var(--accent-ink)]" />
                        ) : (
                            <FileText className="w-4 h-4 shrink-0 opacity-70" />
                        )}
                        <span className="flex-1 truncate">
                            {item.isNew ? `Create sub-page: "${item.title}"` : item.title || 'Untitled'}
                        </span>
                        {!item.isNew && item.parentTitle && (
                            <span className="text-[11px] opacity-60 ml-auto shrink-0">in {item.parentTitle}</span>
                        )}
                    </button>
                ))
            ) : (
                <div className="editor-suggestion-empty">No results</div>
            )}
        </div>
    );
});
