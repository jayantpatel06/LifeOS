import { storage } from "../contexts/storage";
import { remember, forget, versions } from "./history";
import { useDevice } from "../contexts/DeviceSync";
import { scoped, notesKey, store } from "../contexts/sync";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export function useNotebook(enabled = true) {
  const { scope } = useDevice();
  const key = scoped(notesKey, scope);
  const [externalRevision, setExternalRevision] = useState(0);
  const [notes, setNotes] = useState(enabled ? null : []);
  const [status, setStatus] = useState("");
  const current = useRef([]);
  const checkpoint = useRef(new Map());
  const unsaved = useRef(false);
  function show(data) {
    current.current = data;
    setNotes(data);
  }
  function commit(data) {
    store(key, data);
    unsaved.current = false;
    setStatus("");
    show(data);
  }
  useEffect(() => {
    if (!enabled) return;
    try {
      const data = JSON.parse(storage.getItem(key) ?? "[]");
      if (!Array.isArray(data)) throw new Error();
      show(data);
    } catch {
      setStatus("Load failed");
    }
    function syncLocal(event) {
      if (event.key !== key || unsaved.current) return;
      try {
        const next = JSON.parse(storage.getItem(key) ?? "[]");
        if (!Array.isArray(next)) return;
        show(next);
        setExternalRevision((v) => v + 1);
      } catch {
        toast.error("Could not read changes from another tab.");
      }
    }
    window.addEventListener("storage", syncLocal);
    const warn = (e) => {
      if (unsaved.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("storage", syncLocal);
      window.removeEventListener("beforeunload", warn);
    };
  }, [key, enabled]);

  function change(id, patch) {
    const old = current.current.find((n) => n.id === id);
    const last = checkpoint.current.get(id);
    // Keep one snapshot at the start of each editing burst, then at most one per minute.
    const now = Date.now();
    if (old && (old.title || old.content)) {
      if (!last || now - last.edit > 3000 || now - last.saved >= 60000) {
        remember(key, old).catch(() =>
          toast.error("Local note history is unavailable."),
        );
        checkpoint.current.set(id, { edit: now, saved: now });
      } else last.edit = now;
    }
    const data = current.current.map((n) =>
      n.id === id
        ? { ...n, ...patch, updated_at: new Date().toISOString() }
        : n,
    );
    try {
      commit(data);
    } catch {
      show(data);
      unsaved.current = true;
      setStatus("Storage full · unsaved");
    }
  }
  async function create(fields) {
    try {
      const now = new Date().toISOString();
      const note = {
        ...fields,
        id: crypto.randomUUID(),
        created_at: now,
        updated_at: now,
      };
      commit([note, ...current.current]);
      return note;
    } catch {
      toast.error("Could not create note. Check browser storage.");
      return null;
    }
  }
  async function remove(id) {
    try {
      const parent = current.current.find((n) => n.id === id)?.parent_id;
      const first = current.current
        .filter((n) => n.parent_id === id)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0];
      commit(
        current.current
          .filter((n) => n.id !== id)
          .map((n) =>
            n.parent_id === id
              ? { ...n, parent_id: n === first ? parent : first.id }
              : n,
          ),
      );
      forget(key, id).catch(() =>
        toast.error("Could not clear local history."),
      );
      return true;
    } catch {
      toast.error("Could not delete note");
      return false;
    }
  }
  return {
    notes,
    status,
    change,
    create,
    remove,
    externalRevision,
    history: (id) => versions(key, id),
  };
}
