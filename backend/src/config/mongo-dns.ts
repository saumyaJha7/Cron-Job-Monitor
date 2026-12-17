import dns from "node:dns";

const LOOPBACK_DNS_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);
const FALLBACK_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

/**
 * Ensures non-loopback DNS servers are configured before `mongodb+srv://` SRV/TXT lookups.
 * On Windows, Node/Bun's c-ares resolver may default to `127.0.0.1`, causing `querySrv ECONNREFUSED`.
 */
export function ensureSrvDnsServers(): void {
  const customServers = process.env.DNS_SERVERS?.split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  if (customServers && customServers.length > 0) {
    dns.setServers(customServers);
    return;
  }

  const currentServers = dns.getServers();
  const hasOnlyLoopback =
    currentServers.length === 0 ||
    currentServers.every((server) => LOOPBACK_DNS_HOSTS.has(server));

  if (hasOnlyLoopback) {
    dns.setServers(FALLBACK_DNS_SERVERS);
  }
}

export function isSrvRefusedError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const dnsError = error as { code?: unknown; syscall?: unknown };
  return (
    dnsError.code === "ECONNREFUSED" &&
    (dnsError.syscall === "querySrv" || dnsError.syscall === "queryTxt")
  );
}

/**
 * Runs a MongoDB connection attempt with Windows SRV DNS setup and a single
 * fallback retry when a local resolver refuses `querySrv`/`queryTxt`.
 */
export async function withSrvDnsFallback<T>(
  uri: string,
  connectFn: () => Promise<T>,
): Promise<T> {
  if (uri.startsWith("mongodb+srv://")) {
    ensureSrvDnsServers();
  }

  try {
    return await connectFn();
  } catch (error) {
    if (
      uri.startsWith("mongodb+srv://") &&
      isSrvRefusedError(error) &&
      !process.env.DNS_SERVERS?.trim()
    ) {
      dns.setServers(FALLBACK_DNS_SERVERS);
      return await connectFn();
    }
    throw error;
  }
}
