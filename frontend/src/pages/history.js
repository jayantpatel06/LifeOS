import { storage } from "../contexts/storage";
const name = (key, id) => "lifeos.history." + key + "." + id;
export async function versions(key, id) {
  return JSON.parse(storage.getItem(name(key, id)) || "[]");
}
export async function remember(key, note) {
  if (!note || !(note.title || note.content) || !globalThis.indexedDB) return;
  const previous = await versions(key, note.id);
  if (previous[0]?.updated_at !== note.updated_at)
    storage.setItem(
      name(key, note.id),
      JSON.stringify([note, ...previous.slice(0, 9)]),
    );
}
export async function forget(key, id) {
  storage.removeItem(name(key, id));
}
