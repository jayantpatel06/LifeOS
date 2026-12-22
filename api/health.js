const { getDb, handleError } = require("./_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return res.status(200).json({ status: "healthy", service: "LifeOS Sync" });
  } catch (err) {
    return handleError(res, err);
  }
};
