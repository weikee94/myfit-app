// Signed OAuth `state`: proves the callback belongs to the same user who started the flow (CSRF guard)
// and expires after ten minutes. Uses WebCrypto, which exists in Deno and Node.

const TTL_MS = 10 * 60 * 1000;
const enc = new TextEncoder();

const b64url = (bytes: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

export async function signState(secret: string, userId: string, nowMs: number): Promise<string> {
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(12)).buffer);
  const body  = `${userId}.${nowMs + TTL_MS}.${nonce}`;
  return `${body}.${await hmac(secret, body)}`;
}

export async function verifyState(secret: string, state: string | undefined, userId: string, nowMs: number): Promise<boolean> {
  if (!state) return false;
  const parts = state.split('.');
  if (parts.length !== 4) return false;
  const [uid, exp, nonce, sig] = parts;
  if (uid !== userId || Number(exp) < nowMs || !nonce) return false;
  const expected = await hmac(secret, `${uid}.${exp}.${nonce}`);
  // Compare digests of both values so the comparison time does not depend on where they differ.
  const [a, b] = await Promise.all([hmac(secret, expected), hmac(secret, sig)]);
  return a === b;
}
