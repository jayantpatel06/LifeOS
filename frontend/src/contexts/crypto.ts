export function pack(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
function unpack(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

export async function derive(secret: string, salt: string) {
  const source = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: new TextEncoder().encode(salt),
      hash: "SHA-256",
      iterations: 600000,
    },
    source,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encrypt(
  key: CryptoKey,
  context: string,
  plaintext: string,
) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(context) },
    key,
    new TextEncoder().encode(plaintext),
  );
  return "v1." + pack(iv) + "." + pack(new Uint8Array(ciphertext));
}
export async function decrypt(key: CryptoKey, context: string, box: string) {
  const [v, iv, body, extra] = box.split(".");
  if (v !== "v1" || extra !== undefined || !body || !iv)
    throw Error("Unsupported record version");
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: unpack(iv),
      additionalData: new TextEncoder().encode(context),
    },
    key,
    unpack(body),
  );
  return new TextDecoder().decode(plain);
}
