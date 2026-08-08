import { lookup } from "dns/promises";
import net from "net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
]);

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fe80:")) return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  }
  return false;
}

type SafeFetchOptions = {
  /** Allow localhost and private-network targets (e.g. favicons for local dev favourites). */
  allowLocalhost?: boolean;
};

/** Validate a URL for safe server-side fetching. Throws on rejection. */
export async function assertSafeFetchUrl(raw: string, options?: SafeFetchOptions): Promise<URL> {
  const allowLocalhost = options?.allowLocalhost ?? false;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are allowed");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with credentials are not allowed");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!allowLocalhost) {
    if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".localhost")) {
      throw new Error("Localhost targets are not allowed");
    }

    if (net.isIP(hostname)) {
      if (isPrivateIp(hostname)) throw new Error("Private network targets are not allowed");
      return parsed;
    }

    const addresses = await lookup(hostname, { all: true });
    for (const { address } of addresses) {
      if (isPrivateIp(address)) {
        throw new Error("Private network targets are not allowed");
      }
    }
  }

  return parsed;
}
