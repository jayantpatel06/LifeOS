const { handleError, publicUser, requireUser } = require("../_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const auth = await requireUser(req, res);
    if (!auth) return;
    return res.status(200).json(publicUser(auth.user));
  } catch (err) {
    return handleError(res, err);
  }
};
