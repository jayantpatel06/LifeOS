import { useEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { BubbleMenu, FloatingMenu } from "@tiptap/react/menus";
import { DragHandle } from "@tiptap/extension-drag-handle-react";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import Highlight from "@tiptap/extension-highlight";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Typography from "@tiptap/extension-typography";
import {
  Details,
  DetailsContent,
  DetailsSummary,
} from "@tiptap/extension-details";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import TableOfContents from "@tiptap/extension-table-of-contents";
import { Mathematics } from "@tiptap/extension-mathematics";
import Emoji, { emojis } from "@tiptap/extension-emoji";
import { CharacterCount, Focus, Selection } from "@tiptap/extensions";
import UniqueID from "@tiptap/extension-unique-id";
import FileHandler from "@tiptap/extension-file-handler";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import katex from "katex";
import "katex/dist/katex.min.css";
import { toast } from "sonner";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  ChevronRightSquare,
  ChevronUp,
  Code,
  Code2,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  ListTree,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Search,
  Sigma,
  SlidersHorizontal,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table2,
  Underline as UnderlineIcon,
  Undo2,
  Video,
  X,
} from "lucide-react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { cn } from "../lib/utils";
import createSuggestion from "../extensions/suggestion";
import { createEmojiSuggestion } from "../extensions/EmojiList";
import { SlashCommands } from "../extensions/SlashCommands";
import { SearchAndReplace } from "../extensions/SearchReplace";
import { editorLowlight } from "../extensions/editorLowlight";
import Instagram from "../extensions/Instagram";
import YoutubeEmbed from "../extensions/YoutubeEmbed";
import {
  classifyClipboardText,
  parseInstagramUrl,
  parseYouTubeUrl,
  sanitizeLinkUrl,
} from "../extensions/embeds";

const MAX_LOCAL_IMAGE_BYTES = 900000;

const TEXT_COLORS = [
  { label: "Default", value: null },
  { label: "Slate", value: "#64748b" },
  { label: "Crimson", value: "#dc2626" },
  { label: "Amber", value: "#d97706" },
  { label: "Emerald", value: "#059669" },
  { label: "Cobalt", value: "#2563eb" },
  { label: "Violet", value: "#7c3aed" },
];

const HIGHLIGHT_COLORS = [
  { label: "None", value: null },
  { label: "Lime", value: "#d9f99d" },
  { label: "Yellow", value: "#fef08a" },
  { label: "Amber", value: "#fed7aa" },
  { label: "Rose", value: "#fecdd3" },
  { label: "Sky", value: "#bae6fd" },
  { label: "Lavender", value: "#ddd6fe" },
];

const CODE_LANGUAGES = [
  { label: "Auto", value: "" },
  { label: "JavaScript", value: "javascript" },
  { label: "TypeScript", value: "typescript" },
  { label: "Python", value: "python" },
  { label: "Rust", value: "rust" },
  { label: "HTML", value: "xml" },
  { label: "CSS", value: "css" },
  { label: "JSON", value: "json" },
  { label: "Bash", value: "bash" },
  { label: "SQL", value: "sql" },
  { label: "Markdown", value: "markdown" },
];

const bubbleShouldShow = ({ editor: ed, state }) =>
  !state.selection.empty &&
  !ed.isActive("codeBlock") &&
  !ed.isActive("image") &&
  !ed.isActive("youtube") &&
  !ed.isActive("instagram");

const floatingShouldShow = ({ state }) => {
  const { $from, empty } = state.selection;
  return (
    empty &&
    $from.parent.type.name === "paragraph" &&
    $from.parent.content.size === 0
  );
};

async function insertImageFile(file, insertSrc) {
  if (!file || !file.type.startsWith("image/")) return false;
  const toastId = toast.loading("Adding image…");
  try {
    if (file.size > MAX_LOCAL_IMAGE_BYTES) {
      throw new Error("Use an image under 900 KB in local notes");
    }
    const reader = new FileReader();
    const src = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    insertSrc(src);
    toast.success("Image added", { id: toastId });
    return true;
  } catch (error) {
    toast.error(error.message || "Could not read image", { id: toastId });
    return false;
  }
}

const ToolbarBtn = ({ onClick, isActive, icon: Icon, title, disabled }) => (
  <Button
    type="button"
    variant="ghost"
    size="icon"
    disabled={disabled}
    onClick={onClick}
    className={cn(
      "h-8 w-8",
      isActive
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:text-foreground",
    )}
    title={title}
    aria-label={title}
    aria-pressed={Boolean(isActive)}
  >
    <Icon className="w-4 h-4" />
  </Button>
);

const Divider = () => (
  <div className="w-px h-5 bg-muted-foreground/15 rounded-full mx-1 self-center" />
);

const SwatchMenu = ({ title, icon: Icon, activeColor, swatches, onSelect }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn(
          "h-8 w-8",
          activeColor
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
        title={title}
        aria-label={title}
      >
        <Icon className="w-4 h-4" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="note-popup p-2">
      <div className="swatch-grid">
        {swatches.map((swatch) => (
          <button
            key={swatch.label}
            type="button"
            className={cn(
              "swatch-btn",
              swatch.value && activeColor === swatch.value && "is-selected",
            )}
            title={swatch.label}
            aria-label={swatch.label}
            onClick={() => onSelect(swatch.value)}
            style={swatch.value ? { backgroundColor: swatch.value } : undefined}
          >
            {!swatch.value && <X className="w-3.5 h-3.5" />}
          </button>
        ))}
      </div>
    </DropdownMenuContent>
  </DropdownMenu>
);

const MathPreview = ({ latex, displayMode }) => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!latex.trim()) {
      el.textContent = "Preview appears here";
      return;
    }
    try {
      katex.render(latex, el, {
        displayMode,
        throwOnError: false,
      });
    } catch {
      el.textContent = latex;
    }
  }, [latex, displayMode]);

  return <div ref={ref} className="math-preview" />;
};

const EditorToolbar = ({
  editor,
  onOpenLink,
  onOpenEmbed,
  onOpenImage,
  onOpenMath,
  findOpen,
  onToggleFind,
  tocOpen,
  onToggleToc,
  tocCount,
}) => {
  if (!editor) return null;

  const currentColor = editor.getAttributes("textStyle").color || null;
  const currentHighlight = editor.getAttributes("highlight").color || null;
  const inTable = editor.isActive("table");
  const inCodeBlock = editor.isActive("codeBlock");
  const codeLanguage = editor.getAttributes("codeBlock").language || "";

  const currentHeading = editor.isActive("heading", { level: 1 })
    ? "H1"
    : editor.isActive("heading", { level: 2 })
      ? "H2"
      : editor.isActive("heading", { level: 3 })
        ? "H3"
        : "Text";

  return (
    <div className="editor-toolbar-wrap">
      <div className="writing-tools">
        <ToolbarBtn
          title="Undo"
          icon={Undo2}
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <ToolbarBtn
          title="Redo"
          icon={Redo2}
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        />
        <Divider />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="h-8 px-2 text-xs font-semibold gap-1 text-muted-foreground hover:text-foreground"
              title="Text style & headings"
              aria-label="Text style & headings"
            >
              <span>{currentHeading}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="note-popup">
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().setParagraph().run()}
            >
              Paragraph
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
            >
              <Heading1 />
              Heading 1
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
            >
              <Heading2 />
              Heading 2
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
            >
              <Heading3 />
              Heading 3
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Divider />

        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive("bold")}
          icon={Bold}
          title="Bold"
        />
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive("italic")}
          icon={Italic}
          title="Italic"
        />
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive("underline")}
          icon={UnderlineIcon}
          title="Underline"
        />
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleStrike().run()}
          isActive={editor.isActive("strike")}
          icon={Strikethrough}
          title="Strikethrough"
        />

        <SwatchMenu
          title="Text Color"
          icon={Palette}
          activeColor={currentColor}
          swatches={TEXT_COLORS}
          onSelect={(color) => {
            if (!color) editor.chain().focus().unsetColor().run();
            else editor.chain().focus().setColor(color).run();
          }}
        />
        <SwatchMenu
          title="Highlight Color"
          icon={Highlighter}
          activeColor={currentHighlight}
          swatches={HIGHLIGHT_COLORS}
          onSelect={(color) => {
            if (!color) editor.chain().focus().unsetHighlight().run();
            else editor.chain().focus().setHighlight({ color }).run();
          }}
        />
        <Divider />

        <ToolbarBtn
          title="Checklist"
          icon={ListChecks}
          isActive={editor.isActive("taskList")}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
        />
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive("bulletList")}
          icon={List}
          title="Bullet List"
        />
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive("orderedList")}
          icon={ListOrdered}
          title="Ordered List"
        />
        <ToolbarBtn
          title="Toggle Section"
          icon={ChevronRightSquare}
          isActive={editor.isActive("details")}
          onClick={() => {
            if (editor.isActive("details")) {
              editor.chain().focus().unsetDetails().run();
            } else {
              editor.chain().focus().setDetails().run();
            }
          }}
        />
        <Divider />

        <ToolbarBtn
          title="Insert 3×3 Table"
          icon={Table2}
          isActive={inTable}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
        />
        <ToolbarBtn
          title="Insert Math (LaTeX)"
          icon={Sigma}
          isActive={
            editor.isActive("inlineMath") || editor.isActive("blockMath")
          }
          onClick={() => onOpenMath("inline")}
        />
        <ToolbarBtn
          title="Upload Image"
          icon={ImageIcon}
          onClick={onOpenImage}
        />
        <ToolbarBtn
          onClick={onOpenEmbed}
          isActive={editor.isActive("youtube") || editor.isActive("instagram")}
          icon={Video}
          title="Embed YouTube or Instagram"
        />
        <ToolbarBtn
          onClick={() => {
            if (editor.isActive("link")) {
              editor.chain().focus().unsetLink().run();
            } else {
              onOpenLink();
            }
          }}
          isActive={editor.isActive("link")}
          icon={LinkIcon}
          title="Link"
        />
        <Divider />

        <ToolbarBtn
          title="Find & Replace (Ctrl+F)"
          icon={Search}
          isActive={findOpen}
          onClick={onToggleFind}
        />
        <ToolbarBtn
          title={`Outline (${tocCount})`}
          icon={ListTree}
          isActive={tocOpen}
          onClick={onToggleToc}
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              title="More formatting & blocks"
              aria-label="More formatting & blocks"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="note-popup">
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().toggleCode().run()}
            >
              <Code />
              Inline code
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().toggleSubscript().run()}
            >
              <SubscriptIcon />
              Subscript
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().toggleSuperscript().run()}
            >
              <SuperscriptIcon />
              Superscript
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().setTextAlign("left").run()}
            >
              <AlignLeft />
              Align left
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                editor.chain().focus().setTextAlign("center").run()
              }
            >
              <AlignCenter />
              Align center
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().setTextAlign("right").run()}
            >
              <AlignRight />
              Align right
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                editor.chain().focus().setTextAlign("justify").run()
              }
            >
              <AlignJustify />
              Justify
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote />
              Quote
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              <Code2 />
              Code block
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().focus().setHorizontalRule().run()}
            >
              <Minus />
              Horizontal divider
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() =>
                editor.chain().focus().unsetAllMarks().clearNodes().run()
              }
            >
              <RemoveFormatting />
              Clear formatting
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {(inTable || inCodeBlock) && (
        <div className="editor-context-bar">
          {inTable && (
            <div className="table-controls">
              <span>Table</span>
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowBefore().run()}
              >
                +Row ↑
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowAfter().run()}
              >
                +Row ↓
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().deleteRow().run()}
              >
                -Row
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnBefore().run()}
              >
                +Col ←
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnAfter().run()}
              >
                +Col →
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().deleteColumn().run()}
              >
                -Col
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().toggleHeaderRow().run()}
              >
                Header
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().mergeOrSplit().run()}
              >
                Merge/Split
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => editor.chain().focus().deleteTable().run()}
              >
                Delete
              </button>
            </div>
          )}

          {inCodeBlock && (
            <div className="code-controls">
              <label>
                Language
                <select
                  value={codeLanguage}
                  onChange={(e) =>
                    editor
                      .chain()
                      .focus()
                      .updateAttributes("codeBlock", {
                        language: e.target.value || null,
                      })
                      .run()
                  }
                >
                  {CODE_LANGUAGES.map((lang) => (
                    <option key={lang.label} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export function NoteEditor({ note, notes, change, openNote, createChild }) {
  const notesRef = useRef(notes);
  notesRef.current = notes;

  const fileInputRef = useRef(null);
  const [lightboxSrc, setLightboxSrc] = useState("");
  const [, refresh] = useState(0);

  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [isEmbedDialogOpen, setIsEmbedDialogOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");

  const [mathDialog, setMathDialog] = useState({
    open: false,
    mode: "inline",
    latex: "",
    pos: null,
  });

  const [findOpen, setFindOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [replaceTerm, setReplaceTerm] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);

  const [tocOpen, setTocOpen] = useState(false);
  const [tocItems, setTocItems] = useState([]);

  const callbacksRef = useRef({});
  const emojiSuggestion = useMemo(() => createEmojiSuggestion(), []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        link: {
          openOnClick: false,
          HTMLAttributes: {
            target: "_blank",
            rel: "noopener noreferrer",
            class:
              "text-[color:var(--accent-ink)] underline rounded px-0.5 cursor-pointer hover:bg-accent",
          },
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({
        table: { resizable: true },
      }),
      Highlight.configure({ multicolor: true }),
      TextStyleKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Subscript,
      Superscript,
      Typography,
      Details.configure({ persist: true, openWithoutDelay: true }),
      DetailsSummary,
      DetailsContent,
      CodeBlockLowlight.configure({ lowlight: editorLowlight }),
      TableOfContents.configure({
        onUpdate: (anchors) => setTocItems(anchors || []),
      }),
      Mathematics.configure({
        katexOptions: { throwOnError: false },
        inlineOptions: {
          onClick: (node, pos) =>
            callbacksRef.current.openMath?.("inline", node.attrs.latex, pos),
        },
        blockOptions: {
          onClick: (node, pos) =>
            callbacksRef.current.openMath?.("block", node.attrs.latex, pos),
        },
      }),
      Emoji.configure({
        emojis,
        enableEmoticons: true,
        suggestion: emojiSuggestion,
      }),
      CharacterCount,
      Focus.configure({ className: "has-focus", mode: "shallowest" }),
      Selection,
      UniqueID.configure({
        attributeName: "data-block-id",
        types: ["heading", "paragraph", "details", "codeBlock", "table"],
      }),
      FileHandler.configure({
        allowedMimeTypes: [
          "image/png",
          "image/jpeg",
          "image/gif",
          "image/webp",
          "image/svg+xml",
        ],
        consumePasteEvent: true,
        onDrop: (ed, files, pos) => {
          const imageFile = files.find((f) => f.type.startsWith("image/"));
          if (!imageFile) return;
          insertImageFile(imageFile, (src) => {
            if (ed.isDestroyed) return;
            ed.chain()
              .insertContentAt(pos, { type: "image", attrs: { src } })
              .focus()
              .run();
          });
        },
        onPaste: (ed, files) => {
          const imageFile = files.find((f) => f.type.startsWith("image/"));
          if (!imageFile) return;
          insertImageFile(imageFile, (src) => {
            if (!ed.isDestroyed) ed.chain().focus().setImage({ src }).run();
          });
        },
      }),
      Image.configure({
        inline: true,
        allowBase64: true,
        HTMLAttributes: {
          loading: "lazy",
          decoding: "async",
          referrerPolicy: "no-referrer",
        },
      }),
      YoutubeEmbed.configure({
        width: 450,
        height: 270,
        controls: true,
        addPasteHandler: false,
      }),
      Instagram.configure({ width: 280, height: 400 }),
      Mention.configure({
        HTMLAttributes: {
          class:
            "mention bg-accent text-accent-foreground px-1.5 py-0.5 rounded-lg cursor-pointer font-medium hover:underline transition-colors",
        },
        suggestion: createSuggestion(({ query }) => {
          const allNotes = notesRef.current || [];
          const q = query.toLowerCase();
          const matches = q
            ? allNotes.filter((item) => item.title?.toLowerCase().includes(q))
            : [...allNotes];
          const enriched = matches.map((item) => {
            const parent = item.parent_id
              ? allNotes.find((n) => n.id === item.parent_id)
              : null;
            return { ...item, parentTitle: parent?.title || null };
          });
          if (query.length > 0) {
            enriched.push({ id: "new", title: query, isNew: true });
          }
          return enriched;
        }),
      }),
      SlashCommands.configure({
        actions: {
          openMath: (mode) => callbacksRef.current.openMath?.(mode),
          openImage: () => callbacksRef.current.openImage?.(),
          openEmbed: () => callbacksRef.current.openEmbed?.(),
        },
      }),
      SearchAndReplace.configure({
        onOpenFind: () => callbacksRef.current.openFind?.(),
      }),
      Placeholder.configure({
        placeholder:
          "Start writing… Type / for blocks, @ to link a note, : for emoji",
      }),
    ],
    content: note.content || "",
    editorProps: {
      attributes: {
        class:
          "max-w-none w-full focus:outline-none min-h-[240px] text-base leading-relaxed break-words whitespace-pre-wrap [&_img]:max-h-[350px] [&_img]:w-auto [&_img]:rounded-2xl [&_img]:cursor-zoom-in [&_img]:inline-block [&_img]:mr-2 [&_img]:mb-2 [&_img]:align-top",
      },
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain")?.trim();
        const match = classifyClipboardText(text);
        if (!match) return false;

        if (match.kind === "youtube") {
          const node = view.state.schema.nodes.youtube;
          if (!node) return false;
          event.preventDefault();
          view.dispatch(
            view.state.tr.replaceSelectionWith(
              node.create({
                src: match.embedUrl,
                start: match.start || 0,
                width: 450,
                height: 270,
              }),
            ),
          );
          return true;
        }

        if (match.kind === "instagram") {
          const node = view.state.schema.nodes.instagram;
          if (!node) return false;
          event.preventDefault();
          view.dispatch(
            view.state.tr.replaceSelectionWith(
              node.create({
                src: text,
                postId: match.id,
                isReel: match.isReel,
              }),
            ),
          );
          return true;
        }

        if (match.kind === "image") {
          const node = view.state.schema.nodes.image;
          if (!node) return false;
          event.preventDefault();
          view.dispatch(
            view.state.tr.replaceSelectionWith(node.create({ src: match.src })),
          );
          return true;
        }

        return false;
      },
      handleClick: (view, pos, event) => {
        const link = event.target.closest("a");
        if (link && link.href) {
          event.preventDefault();
          window.open(link.href, "_blank", "noopener,noreferrer");
          return true;
        }
        return false;
      },
      handleClickOn: (view, pos, node) => {
        if (node && node.type && node.type.name === "image") {
          const fullSrc =
            node.attrs.alt && node.attrs.alt.trim()
              ? node.attrs.alt
              : node.attrs.src;
          setLightboxSrc(fullSrc);
          return true;
        }
        if (node && node.type && node.type.name === "mention") {
          const id = node.attrs.id;
          if (id) {
            openNote(id);
          }
          return true;
        }
        return false;
      },
      createNoteHandler: createChild,
    },
    onTransaction: () => refresh((v) => v + 1),
    onUpdate: ({ editor: ed }) => change({ content: ed.getHTML() }),
  });

  const openLinkDialog = () => {
    setLinkUrl(editor?.getAttributes("link").href || "");
    setIsLinkDialogOpen(true);
  };

  const openMathEditor = (mode = "inline", latex = "", pos = null) => {
    setMathDialog({ open: true, mode, latex, pos });
  };

  callbacksRef.current = {
    openMath: openMathEditor,
    openImage: () => fileInputRef.current?.click(),
    openEmbed: () => setIsEmbedDialogOpen(true),
    openFind: () => setFindOpen(true),
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await insertImageFile(file, (src) => {
        if (editor && !editor.isDestroyed) {
          editor.chain().focus().setImage({ src }).run();
        }
      });
    }
    e.target.value = "";
  };

  const handleLinkSubmit = (e) => {
    e.preventDefault();
    const safeUrl = sanitizeLinkUrl(linkUrl);
    if (!safeUrl) {
      toast.error("Enter a valid http, https, or mailto link.");
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: safeUrl })
      .run();
    setIsLinkDialogOpen(false);
    setLinkUrl("");
  };

  const handleEmbedSubmit = (e) => {
    e.preventDefault();
    const raw = embedUrl.trim();
    const yt = parseYouTubeUrl(raw);
    if (yt) {
      editor
        .chain()
        .focus()
        .setYoutubeVideo({
          src: yt.embedUrl,
          start: yt.start,
          width: 450,
          height: 270,
        })
        .run();
      setIsEmbedDialogOpen(false);
      setEmbedUrl("");
      return;
    }
    const ig = parseInstagramUrl(raw);
    if (ig) {
      editor.chain().focus().setInstagramPost({ src: raw }).run();
      setIsEmbedDialogOpen(false);
      setEmbedUrl("");
      return;
    }
    toast.error("Paste a valid YouTube or Instagram post/reel link.");
  };

  const handleMathSubmit = (e) => {
    e.preventDefault();
    const latex = mathDialog.latex.trim();
    if (!latex || !editor) return;

    if (mathDialog.pos !== null) {
      if (mathDialog.mode === "block") {
        editor.chain().focus().updateBlockMath({ latex, pos: mathDialog.pos }).run();
      } else {
        editor.chain().focus().updateInlineMath({ latex, pos: mathDialog.pos }).run();
      }
    } else if (mathDialog.mode === "block") {
      editor.chain().focus().insertBlockMath({ latex }).run();
    } else {
      editor.chain().focus().insertInlineMath({ latex }).run();
    }
    setMathDialog((prev) => ({ ...prev, open: false }));
  };

  const handleMathDelete = () => {
    if (!editor || mathDialog.pos === null) return;
    if (mathDialog.mode === "block") {
      editor.chain().focus().deleteBlockMath({ pos: mathDialog.pos }).run();
    } else {
      editor.chain().focus().deleteInlineMath({ pos: mathDialog.pos }).run();
    }
    setMathDialog((prev) => ({ ...prev, open: false }));
  };

  const closeFind = () => {
    setFindOpen(false);
    setSearchTerm("");
    setReplaceTerm("");
    editor?.commands.clearSearch();
    editor?.commands.focus();
  };

  const searchResults = editor?.storage.searchAndReplace?.results || [];
  const searchIndex = editor?.storage.searchAndReplace?.currentIndex || 0;
  const wordCount = editor?.storage.characterCount?.words() ?? 0;
  const charCount = editor?.storage.characterCount?.characters() ?? 0;
  const readMinutes = wordCount ? Math.max(1, Math.ceil(wordCount / 200)) : 0;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      <EditorToolbar
        editor={editor}
        onOpenLink={openLinkDialog}
        onOpenEmbed={() => setIsEmbedDialogOpen(true)}
        onOpenImage={() => fileInputRef.current?.click()}
        onOpenMath={openMathEditor}
        findOpen={findOpen}
        onToggleFind={() => (findOpen ? closeFind() : setFindOpen(true))}
        tocOpen={tocOpen}
        onToggleToc={() => setTocOpen((v) => !v)}
        tocCount={tocItems.length}
      />

      {findOpen && editor && (
        <div
          className="editor-find-bar"
          role="search"
          aria-label="Find and replace in note"
        >
          <div className="editor-find-row">
            <Search className="w-4 h-4 opacity-60 shrink-0" />
            <input
              autoFocus
              value={searchTerm}
              placeholder="Find in note…"
              onChange={(e) => {
                const value = e.target.value;
                setSearchTerm(value);
                editor.commands.setSearchTerm(value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (e.shiftKey) editor.commands.previousSearchResult();
                  else editor.commands.nextSearchResult();
                } else if (e.key === "Escape") {
                  closeFind();
                }
              }}
            />
            <span className="editor-find-count">
              {searchTerm
                ? searchResults.length
                  ? `${searchIndex + 1} / ${searchResults.length}`
                  : "0 / 0"
                : ""}
            </span>
            <button
              type="button"
              className={cn("editor-find-btn", caseSensitive && "is-active")}
              title="Match case"
              aria-label="Match case"
              aria-pressed={caseSensitive}
              onClick={() => {
                const next = !caseSensitive;
                setCaseSensitive(next);
                editor.commands.setCaseSensitive(next);
              }}
            >
              Aa
            </button>
            <button
              type="button"
              className="editor-find-btn"
              title="Previous match"
              aria-label="Previous match"
              disabled={!searchResults.length}
              onClick={() => editor.commands.previousSearchResult()}
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="editor-find-btn"
              title="Next match"
              aria-label="Next match"
              disabled={!searchResults.length}
              onClick={() => editor.commands.nextSearchResult()}
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="editor-find-btn"
              title="Close search"
              aria-label="Close search"
              onClick={closeFind}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="editor-find-row">
            <input
              value={replaceTerm}
              placeholder="Replace with…"
              onChange={(e) => {
                const value = e.target.value;
                setReplaceTerm(value);
                editor.commands.setReplaceTerm(value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") closeFind();
              }}
            />
            <button
              type="button"
              className="editor-find-action"
              disabled={!searchResults.length}
              onClick={() => editor.commands.replaceCurrent()}
            >
              Replace
            </button>
            <button
              type="button"
              className="editor-find-action"
              disabled={!searchResults.length}
              onClick={() => editor.commands.replaceAll()}
            >
              Replace all
            </button>
          </div>
        </div>
      )}

      {tocOpen && (
        <nav className="editor-toc-panel" aria-label="Note outline">
          <div className="editor-toc-head">
            <span>Outline</span>
            <button
              type="button"
              aria-label="Close outline"
              onClick={() => setTocOpen(false)}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {tocItems.length ? (
            <ul>
              {tocItems.map((item) => (
                <li
                  key={item.id}
                  style={{ paddingLeft: `${(item.level - 1) * 14}px` }}
                >
                  <button
                    type="button"
                    className={item.isActive ? "is-active" : undefined}
                    onClick={() => {
                      item.dom?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                      editor?.commands.focus(item.pos + 1);
                    }}
                  >
                    {item.textContent || "Untitled heading"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="editor-toc-empty">
              Add headings (#, ##, ###) to build an outline.
            </p>
          )}
        </nav>
      )}

      {editor && (
        <BubbleMenu
          editor={editor}
          className="editor-bubble-menu"
          shouldShow={bubbleShouldShow}
        >
          <ToolbarBtn
            onClick={() => editor.chain().focus().toggleBold().run()}
            isActive={editor.isActive("bold")}
            icon={Bold}
            title="Bold"
          />
          <ToolbarBtn
            onClick={() => editor.chain().focus().toggleItalic().run()}
            isActive={editor.isActive("italic")}
            icon={Italic}
            title="Italic"
          />
          <ToolbarBtn
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            isActive={editor.isActive("underline")}
            icon={UnderlineIcon}
            title="Underline"
          />
          <ToolbarBtn
            onClick={() => editor.chain().focus().toggleStrike().run()}
            isActive={editor.isActive("strike")}
            icon={Strikethrough}
            title="Strike"
          />
          <ToolbarBtn
            onClick={() => editor.chain().focus().toggleCode().run()}
            isActive={editor.isActive("code")}
            icon={Code}
            title="Code"
          />
          <ToolbarBtn
            onClick={() =>
              editor.chain().focus().toggleHighlight({ color: "#d9f99d" }).run()
            }
            isActive={editor.isActive("highlight")}
            icon={Highlighter}
            title="Highlight"
          />
          <ToolbarBtn
            onClick={() => {
              if (editor.isActive("link")) {
                editor.chain().focus().unsetLink().run();
              } else {
                openLinkDialog();
              }
            }}
            isActive={editor.isActive("link")}
            icon={LinkIcon}
            title="Link"
          />
        </BubbleMenu>
      )}

      {editor && (
        <FloatingMenu
          editor={editor}
          className="editor-floating-menu"
          shouldShow={floatingShouldShow}
        >
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          >
            H1
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          >
            Checklist
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setDetails().run()}
          >
            Toggle
          </button>
          <button
            type="button"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            }
          >
            Table
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            Code
          </button>
          <button type="button" onClick={() => openMathEditor("inline")}>
            Math
          </button>
          <span className="floating-hint">or type /</span>
        </FloatingMenu>
      )}

      <div className="editor-canvas">
        {editor && (
          <DragHandle editor={editor} nested className="tiptap-drag-handle">
            <span title="Drag block to reorder" aria-hidden="true">
              <GripVertical className="w-4 h-4" />
            </span>
          </DragHandle>
        )}
        <EditorContent editor={editor} />
      </div>

      <div className="editor-word-stats">
        <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
        <span>·</span>
        <span>{charCount} {charCount === 1 ? "character" : "characters"}</span>
        {readMinutes > 0 && (
          <>
            <span>·</span>
            <span>{readMinutes} min read</span>
          </>
        )}
      </div>

      <Dialog
        open={isLinkDialogOpen}
        onOpenChange={(open) => {
          setIsLinkDialogOpen(open);
          if (!open) setLinkUrl("");
        }}
      >
        <DialogContent className="note-popup sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Add Link</DialogTitle>
            <DialogDescription>
              Enter the URL to apply to the current selection.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLinkSubmit} className="space-y-4">
            <Input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              autoFocus
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsLinkDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!linkUrl.trim()}>
                Add Link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isEmbedDialogOpen}
        onOpenChange={(open) => {
          setIsEmbedDialogOpen(open);
          if (!open) setEmbedUrl("");
        }}
      >
        <DialogContent className="note-popup sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Embed Video or Post</DialogTitle>
            <DialogDescription>
              Paste a YouTube video/Shorts link or an Instagram post/reel URL.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEmbedSubmit} className="space-y-4">
            <Input
              value={embedUrl}
              onChange={(e) => setEmbedUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://www.instagram.com/reel/..."
              autoFocus
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEmbedDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!embedUrl.trim()}>
                Embed
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={mathDialog.open}
        onOpenChange={(open) => setMathDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="note-popup sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>
              {mathDialog.pos !== null ? "Edit Math Formula" : "Insert Math Formula"}
            </DialogTitle>
            <DialogDescription>
              Write LaTeX syntax (or type $...$ inline and $$...$$ for blocks).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleMathSubmit} className="space-y-3">
            {mathDialog.pos === null && (
              <div className="math-mode-switch">
                <button
                  type="button"
                  aria-pressed={mathDialog.mode === "inline"}
                  onClick={() =>
                    setMathDialog((prev) => ({ ...prev, mode: "inline" }))
                  }
                >
                  Inline ($x^2$)
                </button>
                <button
                  type="button"
                  aria-pressed={mathDialog.mode === "block"}
                  onClick={() =>
                    setMathDialog((prev) => ({ ...prev, mode: "block" }))
                  }
                >
                  Block ($$...$$)
                </button>
              </div>
            )}
            <Input
              value={mathDialog.latex}
              onChange={(e) =>
                setMathDialog((prev) => ({ ...prev, latex: e.target.value }))
              }
              placeholder="E = mc^2 or \sum_{i=1}^n x_i"
              className="font-mono"
              autoFocus
            />
            <MathPreview
              latex={mathDialog.latex}
              displayMode={mathDialog.mode === "block"}
            />
            <DialogFooter>
              {mathDialog.pos !== null && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleMathDelete}
                >
                  Remove
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setMathDialog((prev) => ({ ...prev, open: false }))
                }
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!mathDialog.latex.trim()}>
                {mathDialog.pos !== null ? "Update" : "Insert"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {lightboxSrc && (
        <button
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
          onClick={() => setLightboxSrc("")}
          aria-label="Close image"
        >
          <X className="absolute top-5 right-5 text-white" />
          <img alt="" src={lightboxSrc} className="max-h-full max-w-full" />
        </button>
      )}
    </>
  );
}
