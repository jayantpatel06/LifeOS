const test = require("node:test");
const assert = require("node:assert/strict");
const {
  hashPassword,
  isValidEnvelope,
  isValidRecordId,
  signToken,
  verifyPassword,
  verifyToken,
  versionStamp,
} = require("./mongoApi");

test("hashes and verifies account passwords", () => {
  const hash = hashPassword("secret-password");
  assert.equal(verifyPassword("secret-password", hash), true);
  assert.equal(verifyPassword("wrong-password", hash), false);
});

test("signs and verifies bearer tokens with JWT_SECRET", () => {
  process.env.JWT_SECRET = "test-secret-for-unit-checks";
  const token = signToken({ id: "user-123", email: "user@example.com" });
  const userId = verifyToken({ headers: { authorization: `Bearer ${token}` } });
  assert.equal(userId, "user-123");

  const tampered = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
  assert.equal(
    verifyToken({ headers: { authorization: `Bearer ${tampered}` } }),
    null,
  );
});

test("validates record ids and encrypted envelopes", () => {
  assert.equal(isValidRecordId("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isValidRecordId("../bad"), false);
  assert.equal(isValidEnvelope("v1." + "a".repeat(40)), true);
  assert.equal(isValidEnvelope("v2." + "a".repeat(40)), false);
});

test("sync versions are valid dates for note display and restore", () => {
  const version = versionStamp();
  assert.ok(Number.isFinite(Date.parse(version)));
  assert.match(version, /^\d{4}-\d{2}-\d{2}T.*\.\d+Z$/);
});

test("missing token configuration fails closed", () => {
  const previous = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    assert.throws(() => signToken({ id: "example" }), /JWT_SECRET/);
  } finally {
    if (previous) process.env.JWT_SECRET = previous;
  }
});
