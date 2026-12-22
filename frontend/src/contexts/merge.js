import * as Y from "yjs";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function blocks(html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  return Array.from(t.content.childNodes, (n) => n.outerHTML ?? n.textContent);
}
// Represent each top-level editor block as a separate shared value. If both
// clients changed the same block, keep both versions as independent notes.
function body(base, left, right) {
  const original = blocks(base),
    a = blocks(left),
    b = blocks(right);
  if (
    !original.length ||
    a.length !== original.length ||
    b.length !== original.length
  )
    return null;
  if (original.join("") !== base || a.join("") !== left || b.join("") !== right)
    return null;
  const source = new Y.Doc();
  const shared = source.getMap("blocks");
  original.forEach((v, i) => shared.set(String(i), v));
  const seed = Y.encodeStateAsUpdate(source);
  for (const branch of [a, b]) {
    const doc = new Y.Doc();
    Y.applyUpdate(doc, seed);
    const state = doc.getMap("blocks");
    for (let i = 0; i < branch.length; i++) {
      if (branch[i] === original[i]) continue;
      if (
        shared.get(String(i)) !== original[i] &&
        shared.get(String(i)) !== branch[i]
      )
        return null;
      state.set(String(i), branch[i]);
    }
    Y.applyUpdate(source, Y.encodeStateAsUpdate(doc));
    doc.destroy();
  }
  return original.map((_, i) => shared.get(String(i))).join("");
}
export function mergeChanges(base, left, right) {
  if (!base || !left || !right) return null;
  const out = {};
  for (const k of new Set([
    ...Object.keys(base),
    ...Object.keys(left),
    ...Object.keys(right),
  ])) {
    if (same(left[k], right[k]) || same(base[k], right[k])) out[k] = left[k];
    else if (same(base[k], left[k])) out[k] = right[k];
    else if (k === "content" && typeof base[k] === "string") {
      out[k] = body(base[k], left[k], right[k]);
      if (out[k] === null) return null;
    } else return null;
  }
  return out;
}
