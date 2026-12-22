const crypto = require("crypto");
const {
  getDb,
  handleError,
  hashPassword,
  publicUser,
  readJson,
  signToken,
} = require("../_lib/mongoApi");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (
      !email.includes("@") ||
      email.length > 320 ||
      username.length < 2 ||
      username.length > 120 ||
      password.length < 6 ||
      password.length > 72
    ) {
      return res.status(422).json({ detail: "Invalid input" });
    }

    const db = await getDb();
    const now = new Date().toISOString();
    const user = {
      id: crypto.randomUUID(),
      email,
      username,
      password_hash: hashPassword(password),
      created_at: now,
      updated_at: now,
    };

    try {
      await db.collection("users").insertOne(user);
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({
          detail: "An account with this email already exists.",
        });
      }
      throw err;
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
