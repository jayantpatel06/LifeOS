const {
  KINDS,
  handleError,
  isValidEnvelope,
  isValidRecordId,
  readJson,
  requireUser,
  versionStamp,
} = require("../../_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (!["GET", "PUT"].includes(req.method)) {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const auth = await requireUser(req, res);
    if (!auth) return;
    const { db, user } = auth;

    const kind = String(req.query?.kind || "");
    const id = String(req.query?.id || "");
    const collection = Object.hasOwn(KINDS, kind) && KINDS[kind];
    if (!collection || !isValidRecordId(id)) {
      return res.status(404).json({ detail: "Record unavailable" });
    }

    const col = db.collection(collection);
    const filter = { user_id: user.id, id };
    if (req.method === "GET") {
      const { version } = req.query;
      const offset = Number(req.query.offset);
      if (
        typeof version !== "string" ||
        !Number.isInteger(offset) ||
        offset < 0 ||
        offset >= 9000000
      )
        return res.status(422).json({ detail: "Invalid record range" });
      const row = await col.findOne(
        { ...filter, updated_at: version },
        { projection: { _id: 0, box: 1 } },
      );
      if (!row?.box) return res.status(409).json({ detail: "Record changed" });
      return res
        .status(200)
        .json({ part: row.box.slice(offset, offset + 3000000) });
    }
    const change = await readJson(req);
    if (!user.vault || user.vault !== change?.check) {
      return res.status(409).json({ detail: "Unlock your sync key first" });
    }

    const base =
      typeof change.base === "string" && change.base ? change.base : null;

    if (base) filter.updated_at = base;

    if (change.box === null) {
      if (!base) {
        return res
          .status(409)
          .json({ detail: "Record changed or already exists" });
      }
      const deleted = await col.deleteOne(filter);
      if (deleted.deletedCount === 0) {
        return res
          .status(409)
          .json({ detail: "Record changed or already exists" });
      }
      return res.status(200).json({ version: null });
    }

    // Only assemble a large record after its final piece arrives. Abandoned
    // transfers expire in Atlas and never appear in the user's workspace.
    if (change.upload !== undefined) {
      const { upload, index, box } = change;
      if (
        !isValidRecordId(upload) ||
        ![0, 1, 2].includes(index) ||
        typeof box !== "string" ||
        !box.length ||
        box.length > 3000000
      )
        return res.status(422).json({ detail: "Invalid transfer" });
      const chunks = db.collection("sync_uploads");
      const transfer = { _id: { ...filter, kind, upload }, base };
      if (change.more === true) {
        if (index === 2 || box.length !== 3000000)
          return res.status(422).json({ detail: "Invalid part size" });
        await chunks.updateOne(
          transfer,
          {
            $set: {
              ["part" + index]: box,
              expires: new Date(Date.now() + 3600000),
            },
          },
          { upsert: true },
        );
        return res.status(202).json({ pending: true });
      }
      const parts = await chunks.findOneAndDelete(transfer);
      if (!parts?.part0 || !index || (index === 2 && !parts.part1))
        return res.status(409).json({ detail: "Retry transfer" });
      change.box = parts.part0 + (index === 2 ? parts.part1 : "") + box;
    }
    if (!isValidEnvelope(change.box)) {
      return res.status(422).json({ detail: "Invalid encrypted record." });
    }

    const version = versionStamp();
    const doc = {
      id,
      user_id: user.id,
      updated_at: version,
      box: change.box,
    };

    if (base) {
      const replaced = await col.replaceOne(filter, doc);
      if (replaced.matchedCount === 0) {
        return res
          .status(409)
          .json({ detail: "Record changed or already exists" });
      }
    } else {
      await col.insertOne(doc);
    }

    return res.status(200).json({ version });
  } catch (err) {
    return handleError(res, err);
  }
};
