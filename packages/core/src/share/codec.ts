import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";

const SHARE_PREFIX = "v1.";
const MAX_ENCODED_LENGTH = 8192;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeShareState<T>(payload: T): string {
  const json = JSON.stringify(payload);
  const compressed = deflateSync(strToU8(json), { level: 6 });
  return `${SHARE_PREFIX}${toBase64Url(compressed)}`;
}

export function decodeShareState<T>(encoded: string): T | null {
  try {
    if (!encoded || encoded.length > MAX_ENCODED_LENGTH || !encoded.startsWith(SHARE_PREFIX)) {
      return null;
    }
    const raw = encoded.slice(SHARE_PREFIX.length);
    const compressed = fromBase64Url(raw);
    const inflated = inflateSync(compressed);
    if (inflated.byteLength > 65536) return null;
    return JSON.parse(strFromU8(inflated)) as T;
  } catch {
    return null;
  }
}
