/**
 * Standards-compliant Web Push implementation using only WebCrypto (crypto.subtle)
 * Works identically in Cloudflare Workers and Node.js (>=20) with zero external packages.
 *
 * Implements:
 * - RFC 8291: Message Encryption for Web Push (aes128gcm content encoding)
 * - RFC 8292: Voluntary Application Server Identification (VAPID ES256 JWT)
 */

export interface WebPushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface WebPushMessagePayload {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  category?: 'prayer' | 'dua' | 'ayat' | 'test';
  prayerKey?: string;
  duaCategory?: 'Morning' | 'Evening' | 'Sleep';
  surahNumber?: number;
  ayahNumber?: number;
  verseId?: string;
  timestamp?: number;
}

export interface WebPushSendResult {
  ok: boolean;
  status: number;
  expired: boolean;
  error?: string;
}

export interface VapidCredentials {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecode(input: string): Uint8Array {
  const cleaned = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned + '='.repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

/**
 * HKDF-SHA256 extract + single-block expand (<= 32 bytes)
 */
async function hkdfExtractAndExpand(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const block = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return block.slice(0, length);
}

function utf8Bytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function validateVapidPublicKey(publicKey: string): Uint8Array {
  const raw = base64UrlDecode(publicKey);
  if (raw.length !== 65 || raw[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY must be an uncompressed 65-byte P-256 base64url key.');
  }
  return raw;
}

export async function generateVapidKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;

  const rawPub = new Uint8Array(
    (await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer
  );
  const jwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  if (!jwk.d) {
    throw new Error('Failed to export VAPID private key scalar.');
  }
  return {
    publicKey: base64UrlEncode(rawPub),
    privateKey: jwk.d,
  };
}

export async function importVapidPrivateKey(
  publicKeyB64Url: string,
  privateKeyB64Url: string
): Promise<CryptoKey> {
  const pubRaw = validateVapidPublicKey(publicKeyB64Url);
  const privRaw = base64UrlDecode(privateKeyB64Url);
  if (privRaw.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY must be a 32-byte P-256 raw scalar in base64url.');
  }

  const x = base64UrlEncode(pubRaw.slice(1, 33));
  const y = base64UrlEncode(pubRaw.slice(33, 65));
  const d = base64UrlEncode(privRaw);

  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d,
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
}

/**
 * Ensures WebCrypto ES256 signature is 64-byte IEEE P1363 (r || s).
 * Node.js / Workers WebCrypto ECDSA returns 64-byte P1363, with defensive DER fallback.
 */
function ensureP1363Signature(sig: Uint8Array): Uint8Array {
  if (sig.length === 64) return sig;
  if (sig[0] === 0x30) {
    let offset = 2;
    if (sig[1] & 0x80) {
      offset = 2 + (sig[1] & 0x7f);
    }
    if (sig[offset] !== 0x02) throw new Error('Invalid DER signature');
    const rLen = sig[offset + 1];
    const r = sig.slice(offset + 2, offset + 2 + rLen);
    const sStart = offset + 2 + rLen;
    if (sig[sStart] !== 0x02) throw new Error('Invalid DER signature');
    const sLen = sig[sStart + 1];
    const s = sig.slice(sStart + 2, sStart + 2 + sLen);

    const out = new Uint8Array(64);
    out.set(r.length > 32 ? r.slice(r.length - 32) : r, 32 - Math.min(32, r.length));
    out.set(s.length > 32 ? s.slice(s.length - 32) : s, 64 - Math.min(32, s.length));
    return out;
  }
  throw new Error(`Unexpected ECDSA signature length: ${sig.length}`);
}

export async function buildVapidAuthHeader(params: {
  endpoint: string;
  publicKey: string;
  privateKey: string;
  subject: string;
  expirationSeconds?: number;
}): Promise<string> {
  const endpointUrl = new URL(params.endpoint);
  const audience = endpointUrl.origin;
  const exp = Math.floor(Date.now() / 1000) + (params.expirationSeconds ?? 12 * 60 * 60);
  const subject =
    params.subject && (params.subject.startsWith('mailto:') || params.subject.startsWith('https://'))
      ? params.subject
      : 'mailto:support@noorai.app';

  const headerB64 = base64UrlEncode(utf8Bytes(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claimsB64 = base64UrlEncode(
    utf8Bytes(
      JSON.stringify({
        aud: audience,
        exp,
        sub: subject,
      })
    )
  );
  const signingInput = `${headerB64}.${claimsB64}`;

  const key = await importVapidPrivateKey(params.publicKey, params.privateKey);
  const rawSig = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      toArrayBuffer(utf8Bytes(signingInput))
    )
  );
  const p1363Sig = ensureP1363Signature(rawSig);
  const jwt = `${signingInput}.${base64UrlEncode(p1363Sig)}`;
  return `vapid t=${jwt}, k=${params.publicKey.trim()}`;
}

export async function encryptWebPushPayload(
  plaintext: Uint8Array,
  subscription: Pick<WebPushSubscriptionRecord, 'p256dh' | 'auth'>
): Promise<Uint8Array> {
  const uaPubBytes = base64UrlDecode(subscription.p256dh);
  if (uaPubBytes.length !== 65 || uaPubBytes[0] !== 0x04) {
    throw new Error('Invalid subscriber p256dh public key.');
  }
  const authSecret = base64UrlDecode(subscription.auth);
  if (authSecret.length !== 16) {
    throw new Error('Invalid subscriber auth secret.');
  }

  const uaPubKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPubBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const asKeyPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const asPubBytes = new Uint8Array(
    (await crypto.subtle.exportKey('raw', asKeyPair.publicKey)) as ArrayBuffer
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPubKey } as unknown as Parameters<SubtleCrypto['deriveBits']>[0],
      asKeyPair.privateKey,
      256
    )
  );

  const keyInfo = concatBytes(
    utf8Bytes('WebPush: info\u0000'),
    uaPubBytes,
    asPubBytes
  );
  const ikm = await hkdfExtractAndExpand(authSecret, sharedSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdfExtractAndExpand(
    salt,
    ikm,
    utf8Bytes('Content-Encoding: aes128gcm\u0000'),
    16
  );
  const nonce = await hkdfExtractAndExpand(
    salt,
    ikm,
    utf8Bytes('Content-Encoding: nonce\u0000'),
    12
  );

  const cekKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(cek),
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  // Append final record padding delimiter 0x02 per RFC 8291 Section 2
  const paddedPlaintext = concatBytes(plaintext, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(nonce),
        tagLength: 128,
      },
      cekKey,
      toArrayBuffer(paddedPlaintext)
    )
  );

  // Header: salt (16) || rs (4B BE = 4096) || idlen (1B = 65) || keyid (65B asPub)
  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = 65;
  header.set(asPubBytes, 21);

  return concatBytes(header, ciphertext);
}

export async function sendWebPushNotification(params: {
  subscription: WebPushSubscriptionRecord;
  payload: WebPushMessagePayload;
  vapid: VapidCredentials;
  ttlSeconds?: number;
  urgency?: 'very-low' | 'low' | 'normal' | 'high';
  topic?: string;
}): Promise<WebPushSendResult> {
  try {
    const bodyBytes = await encryptWebPushPayload(
      utf8Bytes(JSON.stringify(params.payload)),
      params.subscription
    );
    const authorization = await buildVapidAuthHeader({
      endpoint: params.subscription.endpoint,
      publicKey: params.vapid.publicKey,
      privateKey: params.vapid.privateKey,
      subject: params.vapid.subject,
    });

    const headers: Record<string, string> = {
      Authorization: authorization,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(Math.max(60, Math.min(86400, params.ttlSeconds ?? 900))),
      Urgency: params.urgency ?? 'high',
    };

    if (params.topic) {
      const safeTopic = params.topic.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
      if (safeTopic) {
        headers.Topic = safeTopic;
      }
    }

    const res = await fetch(params.subscription.endpoint, {
      method: 'POST',
      headers,
      body: toArrayBuffer(bodyBytes),
    });

    if (res.status >= 200 && res.status < 300) {
      return { ok: true, status: res.status, expired: false };
    }

    const detail = await res.text().catch(() => '');
    const expired =
      res.status === 404 ||
      res.status === 410 ||
      /unsubscribed|expired|BadDeviceToken|Unregistered/i.test(detail);

    return {
      ok: false,
      status: res.status,
      expired,
      error: detail ? `Push service ${res.status}: ${detail.slice(0, 180)}` : `Push service HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      expired: false,
      error: err instanceof Error ? err.message : 'Failed to send Web Push message',
    };
  }
}
