// Keep source notes intact. Reuse IDs so an existing board copy always wins.
export function migrateStickies(day, notes) {
  if (day.stickiesMigrated) return day;
  const existing = day.stickies || [];
  const seen = new Set(existing.map((item) => item.id));
  const copies = [];
  for (const note of notes) {
    if (note.categories?.[0] !== "Sticky Notes" || seen.has(note.id)) continue;
    seen.add(note.id);
    const template = document.createElement("template");
    template.innerHTML = note.content || "";
    const body = template.content;
    body.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    body
      .querySelectorAll("p, div, li, h1, h2, h3, blockquote")
      .forEach((block) => {
        block.append("\n");
      });
    const text = [note.title, body.textContent.trim()]
      .filter(Boolean)
      .join("\n");
    copies.push({
      id: note.id,
      text,
      star: !!note.is_favorite,
      tint:
        note.tags?.find((tag) => tag.startsWith("tint:"))?.slice(5) || "butter",
    });
  }
  // Commit the marker with the copies so later deletions stay deleted.
  return { ...day, stickies: [...copies, ...existing], stickiesMigrated: true };
}
