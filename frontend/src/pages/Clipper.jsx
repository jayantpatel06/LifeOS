import { useDevice } from "../contexts/DeviceSync";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../components/ui/dialog";
function read() {
  try {
    const value = JSON.parse(decodeURIComponent(window.location.hash.slice(6)));
    const url = new URL(value.url);
    if (!["https:", "http:"].includes(url.protocol)) return null;
    return {
      title: String(value.title || url.hostname).slice(0, 250),
      url: url.href,
      text: String(value.text || "").slice(0, 50000),
    };
  } catch {
    return null;
  }
}
export function Clipper({ add, books }) {
  const { scope, enabled } = useDevice();
  const [clip, setClip] = useState(read);
  const [book, setBook] = useState("Web clips");
  const [saving, setSaving] = useState(false);
  function close() {
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname,
    );
    setClip(null);
  }
  if (!clip) return null;
  async function save(e) {
    e.preventDefault();
    const body = document.createElement("div");
    const source = document.createElement("a");
    source.href = clip.url;
    source.textContent = clip.url;
    body.append(source);
    for (const line of clip.text.split(/\n+/)) {
      const p = document.createElement("p");
      p.textContent = line;
      body.append(p);
    }
    setSaving(true);
    const item = await add({
      title: clip.title,
      content: body.innerHTML,
      categories: [book.trim() || "Web clips"],
      tags: ["web"],
    });
    setSaving(false);
    if (item) close();
  }
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="note-popup max-h-[90dvh] overflow-auto">
        <DialogTitle>Save web clip</DialogTitle>
        <DialogDescription>
          {!scope
            ? "Save to this browser only."
            : enabled
              ? "Save and sync this note."
              : "Save on this device until sync resumes."}
        </DialogDescription>
        <form onSubmit={save}>
          <label>
            Title
            <input
              value={clip.title}
              required
              onChange={(e) => setClip({ ...clip, title: e.target.value })}
            />
          </label>
          <p className="break-all text-xs mb-3">{clip.url}</p>
          <label>
            Text
            <textarea
              className="w-full h-40 border border-gray-200 p-2 rounded-lg"
              value={clip.text}
              onChange={(e) => setClip({ ...clip, text: e.target.value })}
            />
          </label>
          <label>
            Notebook
            <input
              list="clip-books"
              value={book}
              onChange={(e) => setBook(e.target.value)}
            />
          </label>
          <datalist id="clip-books">
            {books.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </datalist>
          <button className="new-note" disabled={saving}>
            Save clip
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
