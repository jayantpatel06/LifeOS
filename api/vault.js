const {
  handleError,
  isValidEnvelope,
  readJson,
  requireUser,
} = require("./_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const auth = await requireUser(req, res);
    if (!auth) return;
    const { db, user } = auth;

    if (req.method === "GET") {
      return res.status(200).json({ check: user.vault || null });
    }

    const body = await readJson(req);
    const check = body?.check;
    if (!isValidEnvelope(check, 512)) {
      return res.status(422).json({ detail: "Invalid sync check envelope." });
    }

    const result = await db
      .collection("users")
      .findOneAndUpdate(
        { id: user.id, vault: { $exists: false } },
        { $set: { vault: check, updated_at: new Date().toISOString() } },
        { returnDocument: "after", projection: { _id: 0, vault: 1 } },
      );

    if (!result) {
      return res
        .status(409)
        .json({ detail: "Vault key check already initialized." });
    }

    return res.status(200).json({ check: result.vault });
  } catch (err) {
    return handleError(res, err);
  }
};
