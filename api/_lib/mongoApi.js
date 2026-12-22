const crypto = require("crypto");
const { MongoClient } = require("mongodb");

const KINDS = {
  notes: "notes",
  tasks: "tasks",
  sessions: "device_sessions",
  planner: "planner",
  tools: "tools",
  files: "files",
};

const RECORD_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function getMongoUrl() {
  const url = process.env.MONGO_URL || process.env.MONGODB_URI;
  if (!url || !url.trim()) {
    throw Object.assign(new Error("MONGO_URL is not configured"), {
      status: 503,
    });
  }
  return url.trim();
}

function getDbName() {
  return (process.env.DB_NAME || "lifeos").trim() || "lifeos";
}

function getTokenSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret)
    throw Object.assign(new Error("JWT_SECRET is not configured"), {
      status: 503,
    });
  return crypto.createHash("sha256").update(secret).digest();
}

async function getDb() {
  const cache = (globalThis.__lifeosMongo ??= {
    clientPromise: null,
    indexed: false,
  });

  if (!cache.clientPromise) {
    getTokenSecret(); // Fail before account creation if signing is unavailable.
    const client = new MongoClient(getMongoUrl(), {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    cache.clientPromise = client.connect().catch((err) => {
      cache.clientPromise = null;
      throw err;
    });
  }

  const client = await cache.clientPromise;
  const db = client.db(getDbName());

  if (!cache.indexed) {
    await db.collection("users").createIndex({ id: 1 }, { unique: true });
    await db.collection("users").createIndex({ email: 1 }, { unique: true });
    for (const col of Object.values(KINDS)) {
      await db
        .collection(col)
        .createIndex({ user_id: 1, id: 1 }, { unique: true });
    }
    await db
      .collection("sync_uploads")
      .createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
    cache.indexed = true;
  }

  return db;
}

function isValidRecordId(id) {
  return typeof id === "string" && RECORD_ID_RE.test(id);
}

function isValidEnvelope(value, maxLength = 9_000_000) {
  return (
    typeof value === "string" &&
    value.startsWith("v1.") &&
    value.length >= 40 &&
    value.length <= maxLength
  );
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `s1.${salt}.${derived}`;
}

function verifyPassword(password, stored) {
  if (typeof password !== "string" || typeof stored !== "string") return false;
  const parts = stored.split(".");
  if (parts.length !== 3 || parts[0] !== "s1") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function b64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function unb64url(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(
    str.replace(/-/g, "+").replace(/_/g, "/") + pad,
    "base64",
  ).toString("utf8");
}

function signToken(user) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
  const payload = b64url(
    JSON.stringify({ sub: user.id, email: user.email, exp }),
  );
  const sig = b64url(
    crypto
      .createHmac("sha256", getTokenSecret())
      .update(`${header}.${payload}`)
      .digest(),
  );
  return `${header}.${payload}.${sig}`;
}

function verifyToken(req) {
  const auth = req.headers?.authorization || req.headers?.Authorization || "";
  if (typeof auth !== "string" || !auth.startsWith("Bearer ")) {
    return null;
  }
  const token = auth.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = b64url(
    crypto
      .createHmac("sha256", getTokenSecret())
      .update(`${header}.${payload}`)
      .digest(),
  );
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const claims = JSON.parse(unb64url(payload));
    if (!claims?.sub || !claims?.exp) return null;
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;
    return String(claims.sub);
  } catch {
    return null;
  }
}

async function requireUser(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const userId = verifyToken(req);
  if (!userId) {
    res.status(401).json({ detail: "Sign in again" });
    return null;
  }
  const db = await getDb();
  const user = await db
    .collection("users")
    .findOne({ id: userId }, { projection: { _id: 0, password_hash: 0 } });
  if (!user) {
    res.status(401).json({ detail: "Sign in again" });
    return null;
  }
  return { db, user };
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    created_at: user.created_at,
  };
}

function versionStamp() {
  return new Date()
    .toISOString()
    .replace("Z", crypto.randomInt(100000, 1000000) + "Z");
}

async function readJson(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === "string") {
    return req.body ? JSON.parse(req.body) : {};
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function handleError(res, err) {
  if (err?.code === 11000) {
    return res.status(409).json({ detail: "Record changed or already exists" });
  }
  const status = err?.status || 500;
  const detail =
    status < 500
      ? err.message
      : "Sync service unavailable. Check your server configuration.";
  return res.status(status).json({ detail });
}

module.exports = {
  KINDS,
  getDb,
  handleError,
  hashPassword,
  isValidEnvelope,
  isValidRecordId,
  publicUser,
  readJson,
  requireUser,
  signToken,
  verifyPassword,
  verifyToken,
  versionStamp,
};
