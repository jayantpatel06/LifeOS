const {
  getDb,
  hashPassword,
  handleError,
  publicUser,
  readJson,
  signToken,
  verifyPassword,
} = require("../_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const body = await readJson(req);
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email.includes("@") || !password || password.length > 72) {
      return res.status(422).json({ detail: "Invalid input" });
    }

    const db = await getDb();
    const user = await db.collection("users").findOne({ email });
    // Upgrade earlier accounts on successful sign-in without changing their IDs or vaults.
    const stored = user?.password_hash;
    const legacy = typeof stored === "string" && /^\$2[aby]\$/.test(stored);
    const matches = legacy
      ? Buffer.byteLength(password) <= 72 &&
        (await require("bcryptjs").compare(password, stored))
      : verifyPassword(password, stored);
    if (!matches) {
      return res.status(401).json({ detail: "Invalid email or password" });
    }

    if (legacy) {
      await db
        .collection("users")
        .updateOne(
          { id: user.id, password_hash: stored },
          { $set: { password_hash: hashPassword(password) } },
        );
    }
    return res.status(200).json({
      user: publicUser(user),
      access_token: signToken(user),
      token_type: "bearer",
    });
  } catch (err) {
    return handleError(res, err);
  }
};
