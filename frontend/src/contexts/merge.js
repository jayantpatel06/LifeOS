const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function blocks(html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  return Array.from(t.content.childNodes, (n) => n.outerHTML ?? n.textContent);
}

// Merge top-level HTML blocks independently when both edits keep the same block count;
// overlapping edits on the same block return null so a separate copy is kept.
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
  const merged = [];
  for (let i = 0; i < original.length; i++) {
    if (a[i] === b[i] || a[i] === original[i]) merged.push(b[i]);
    else if (b[i] === original[i]) merged.push(a[i]);
    else return null;
  }
  return merged.join("");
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
