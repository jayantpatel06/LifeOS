import { TaskList, TaskItem } from "@tiptap/extension-list";
import { useState, useRef } from "react";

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

import { toast } from "sonner";

import { useEditor, EditorContent } from "@tiptap/react";
import { cn } from "../lib/utils";

import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import createSuggestion from "../extensions/suggestion";
import Instagram from "../extensions/Instagram";
import YoutubeEmbed from "../extensions/YoutubeEmbed";
import {
  classifyClipboardText,
  parseInstagramUrl,
  parseYouTubeUrl,
  sanitizeLinkUrl,
} from "../extensions/embeds";
import {
  ListChecks,
  Bold,
  Italic,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Quote,
  Heading1,
  Heading2,
  Link as LinkIcon,
  Image as ImageIcon,
  Video,
  X,
  Undo2,
  Redo2,
} from "lucide-react";

const MAX_LOCAL_IMAGE_BYTES = 900000;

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

const ToolbarBtn = ({ onClick, isActive, icon: Icon, title }) => (
  <Button
    type="button"
    variant="ghost"
    size="icon"
    onClick={onClick}
    className={cn(
      "h-8 w-8",
      isActive
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:text-foreground",
    )}
    title={title}
    aria-label={title}
    aria-pressed={isActive}
  >
    <Icon className="w-4 h-4" />
  </Button>
);

const EditorToolbar = ({ editor }) => {
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [isEmbedDialogOpen, setIsEmbedDialogOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");
  if (!editor) return null;

  const handleOpenLinkDialog = () => {
    setLinkUrl(editor.getAttributes("link").href || "");
    setIsLinkDialogOpen(true);
  };

  const handleCloseLinkDialog = (open) => {
    setIsLinkDialogOpen(open);
    if (!open) {
      setLinkUrl("");
    }
  };

  const handleCloseEmbedDialog = (open) => {
    setIsEmbedDialogOpen(open);
    if (!open) {
      setEmbedUrl("");
    }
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
    handleCloseLinkDialog(false);
  };

  const handleEmbedSubmit = (e) => {
    e.preventDefault();
    const raw = embedUrl.trim();
    const yt = parseYouTubeUrl(raw);
    if (yt) {
      editor
        .chain()
        .focus()
        .setYoutubeVideo({ src: yt.embedUrl, start: yt.start, width: 450, height: 270 })
        .run();
      handleCloseEmbedDialog(false);
      return;
    }
    const ig = parseInstagramUrl(raw);
    if (ig) {
      editor.chain().focus().setInstagramPost({ src: raw }).run();
      handleCloseEmbedDialog(false);
      return;
    }
    toast.error("Paste a valid YouTube or Instagram post/reel link.");
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await insertImageFile(file, (src) => {
        if (!editor.isDestroyed) editor.commands.setImage({ src });
      });
    }
    e.target.value = "";
  };

  return (
    <>
      <div className="writing-tools">
        <ToolbarBtn
          title="Undo"
          icon={Undo2}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <ToolbarBtn
          title="Redo"
          icon={Redo2}
          onClick={() => editor.chain().focus().redo().run()}
        />
        <div className="w-px h-5 bg-muted-foreground/15 rounded-full mx-1 self-center" />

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
          onClick={() => editor.chain().focus().toggleStrike().run()}
          isActive={editor.isActive("strike")}
          icon={Strikethrough}
          title="Strikethrough"
        />

        <div className="w-px h-5 bg-muted-foreground/15 rounded-full mx-1 self-center" />

        <ToolbarBtn
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 1 }).run()
          }
          isActive={editor.isActive("heading", { level: 1 })}
          icon={Heading1}
          title="Heading 1"
        />
        <ToolbarBtn
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          isActive={editor.isActive("heading", { level: 2 })}
          icon={Heading2}
          title="Heading 2"
        />

        <div className="w-px h-5 bg-muted-foreground/15 rounded-full mx-1 self-center" />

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
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          isActive={editor.isActive("blockquote")}
          icon={Quote}
          title="Quote"
        />
        <ToolbarBtn
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          isActive={editor.isActive("codeBlock")}
          icon={Code}
          title="Code Block"
        />

        <div className="w-px h-5 bg-muted-foreground/15 rounded-full mx-1 self-center" />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          onClick={() => document.getElementById("image-upload").click()}
          title="Upload Image"
          aria-label="Upload Image"
        >
          <ImageIcon className="w-4 h-4" />
        </Button>
        <input
          type="file"
          id="image-upload"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />

        <ToolbarBtn
          onClick={() => setIsEmbedDialogOpen(true)}
          isActive={editor.isActive("youtube") || editor.isActive("instagram")}
          icon={Video}
          title="Embed YouTube or Instagram"
        />

        <ToolbarBtn
          onClick={() => {
            if (editor.isActive("link")) {
              editor.chain().focus().unsetLink().run();
            } else {
              handleOpenLinkDialog();
            }
          }}
          isActive={editor.isActive("link")}
          icon={LinkIcon}
          title="Link"
        />
      </div>

      <Dialog open={isLinkDialogOpen} onOpenChange={handleCloseLinkDialog}>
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
                onClick={() => handleCloseLinkDialog(false)}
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

      <Dialog open={isEmbedDialogOpen} onOpenChange={handleCloseEmbedDialog}>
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
                onClick={() => handleCloseEmbedDialog(false)}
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
    </>
  );
};
export function NoteEditor({ note, notes, change, openNote, createChild }) {
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const [lightboxSrc, setLightboxSrc] = useState("");
  const [, refresh] = useState(0);
  const editor = useEditor({
    extensions: [
      TaskList,
      TaskItem,
      StarterKit.configure({
        link: {
          openOnClick: false,
          HTMLAttributes: {
            target: "_blank",
            rel: "noopener noreferrer",
            class:
              "text-[color:var(--accent-ink)] underline cursor-pointer hover:bg-accent",
          },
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
          // Add parent name for disambiguation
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
      Placeholder.configure({ placeholder: "Start writing..." }),
    ],
    content: note.content || "",
    editorProps: {
      attributes: {
        class:
          " max-w-none w-full focus:outline-none min-h-[200px]  text-base leading-relaxed break-words whitespace-pre-wrap [&_img]:max-h-[350px] [&_img]:w-auto [&_img]:rounded-2xl  [&_img]:cursor-zoom-in [&_img]:inline-block [&_img]:mr-2 [&_img]:mb-2 [&_img]:align-top",
      },
      handlePaste: (view, event) => {
        const files = Array.from(event.clipboardData?.files || []);
        const imageFile = files.find((f) => f.type.startsWith("image/"));
        if (imageFile) {
          event.preventDefault();
          insertImageFile(imageFile, (src) => {
            const node = view.state.schema.nodes.image;
            if (!node || view.isDestroyed) return;
            view.dispatch(view.state.tr.replaceSelectionWith(node.create({ src })));
          });
          return true;
        }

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
      handleClickOn: (view, pos, node, nodePos, event, direct) => {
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
    onUpdate: ({ editor }) => change({ content: editor.getHTML() }),
  });
  return (
    <>
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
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
