import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

import type { AdminUser } from "./service";

/**
 * Cloudflare Access settings, from environment variables:
 * ACCESS_TEAM_DOMAIN (https://<team>.cloudflareaccess.com), ACCESS_AUD (the application's AUD tag),
 * ADMIN_OWNER_EMAILS (comma-separated; everyone else Access lets in is staff; empty means all are owners).
 */
export type AccessConfig = { teamDomain?: string; audience?: string; ownerEmails?: string };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const DEV_USER: AdminUser = { email: "dev@localhost", role: "owner" };

const remoteKeys = new Map<string, JWTVerifyGetKey>();

function teamKeys(teamDomain: string) {
  let keys = remoteKeys.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    remoteKeys.set(teamDomain, keys);
  }
  return keys;
}

function cookie(headers: Headers, name: string) {
  for (const part of (headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return undefined;
}

const hostname = (host: string) => (host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0]);

/**
 * Who is using the admin. Cloudflare Access stands in front of /admin and signs a token for each
 * signed-in user; it is checked here too, so the admin stays closed even if a request reaches the
 * Worker some other way (for example its workers.dev address). Until Access is set up, only
 * localhost gets in, as a developer with the owner role.
 */
export async function authenticate(
  request: { headers: Headers; host: string },
  config: AccessConfig,
  keys?: JWTVerifyGetKey,
): Promise<AdminUser | null> {
  const teamDomain = config.teamDomain?.replace(/\/+$/, "");
  if (!teamDomain || !config.audience) {
    return LOCAL_HOSTS.has(hostname(request.host)) ? DEV_USER : null;
  }

  const token = request.headers.get("cf-access-jwt-assertion") ?? cookie(request.headers, "CF_Authorization");
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, keys ?? teamKeys(teamDomain), {
      issuer: teamDomain,
      audience: config.audience,
    });
    if (typeof payload.email !== "string" || !payload.email) return null;
    const email = payload.email.toLowerCase();
    const owners = (config.ownerEmails ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    return { email, role: owners.length === 0 || owners.includes(email) ? "owner" : "staff" };
  } catch {
    return null;
  }
}
