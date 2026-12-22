const { KINDS, handleError, requireUser } = require("./_lib/mongoApi");

// Accounts created before encrypted sync can still upgrade on their next sync.
function legacyValue(kind, row) {
  if (kind === "tasks")
    return {
      title: row.title,
      day: row.due_date || row.created_at?.slice(0, 10),
      done:
        row.status === "completed"
          ? (row.completed_at || row.updated_at)?.slice(0, 10)
          : null,
      star: !!row.is_pinned,
    };
  if (kind === "sessions") return { day: row.day, minutes: row.minutes };
  if (kind === "notes")
    return {
      title: row.title || "",
      content: row.content || "",
      categories: row.categories || [row.category || "general"],
      tags: row.tags || [],
      is_favorite: !!row.is_favorite,
      has_cover: !!row.has_cover,
      parent_id: row.parent_id || null,
    };
  throw Error("Unknown record format");
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET")
    return res.status(405).json({ detail: "Method not allowed" });
  try {
    const auth = await requireUser(req, res);
    if (!auth) return;
    const { db, user } = auth;
    const requested =
      typeof req.query?.kinds === "string" ? req.query.kinds.split(",") : null;
    const compact = req.query?.compact === "1";
    const out = { owner: user.id, check: user.vault || null };
    // Keep space for the complete list of IDs. Missing rows represent deletions.
    let remaining = 2000000;
    for (const [kind, collection] of Object.entries(KINDS)) {
      if (requested && !requested.includes(kind)) continue;
      out[kind] = [];
      const pipeline = [
        { $match: { user_id: user.id } },
        { $sort: { updated_at: -1 } },
      ];
      // Leave large ciphertext in Atlas until a device requests that version.
      if (compact)
        pipeline.push(
          { $set: { size: { $strLenBytes: { $ifNull: ["$box", ""] } } } },
          {
            $set: {
              box: { $cond: [{ $gt: ["$size", 100000] }, "$$REMOVE", "$box"] },
            },
          },
        );
      const cursor = db.collection(collection).aggregate(pipeline);
      for await (const row of cursor) {
        const record = { id: row.id, version: row.updated_at };
        if (compact && row.size > Math.min(remaining, 100000))
          record.size = row.size;
        else if (!row.box) {
          record.value = legacyValue(kind, row);
          record.created_at = row.created_at;
        } else {
          record.box = row.box;
          remaining -= row.box.length;
        }
        out[kind].push(record);
      }
    }
    return res.status(200).json(out);
  } catch (err) {
    return handleError(res, err);
  }
};
