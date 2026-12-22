const {
  KINDS,
  handleError,
  publicUser,
  requireUser,
} = require("../_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (!["GET", "DELETE"].includes(req.method)) {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const auth = await requireUser(req, res);
    if (!auth) return;
    const { db, user } = auth;

    if (req.method === "DELETE") {
      await Promise.all([
        ...Object.values(KINDS).map((col) =>
          db.collection(col).deleteMany({ user_id: user.id }),
        ),
        db.collection("users").deleteOne({ id: user.id }),
      ]);
      return res.status(200).json({ deleted: true });
    }

    return res.status(200).json(publicUser(user));
  } catch (err) {
    return handleError(res, err);
  }
};
