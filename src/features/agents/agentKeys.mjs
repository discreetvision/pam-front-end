function pem(label, bytes) {
  const encoded = btoa(String.fromCharCode(...bytes));
  return (
    "-----BEGIN " +
    label +
    "-----\n" +
    encoded.match(/.{1,64}/g).join("\n") +
    "\n-----END " +
    label +
    "-----\n"
  );
}

// The private key never goes into a request, React state or browser storage.
export async function generateAgentKey() {
  if (!globalThis.crypto?.subtle)
    throw Error("Open PAM over HTTPS or localhost to generate agent keys.");
  let pair;
  try {
    pair = await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]);
  } catch {
    throw Error("Use a browser that supports Ed25519 key generation.");
  }
  const publicKey = pem(
    "PUBLIC KEY",
    new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)),
  );
  const bytes = new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  );
  try {
    return {
      publicKey,
      file: new Blob([pem("PRIVATE KEY", bytes)], {
        type: "application/octet-stream",
      }),
    };
  } finally {
    bytes.fill(0);
  }
}
