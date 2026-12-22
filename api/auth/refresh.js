const {
  handleError,
  publicUser,
  requireUser,
  signToken,
} = require("../_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const auth = await requireUser(req, res);
    if (!auth) return;
    return res.status(200).json({
      user: publicUser(auth.user),
      access_token: signToken(auth.user),
      token_type: "bearer",
    });
  } catch (err) {
    return handleError(res, err);
  }
};
