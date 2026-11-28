import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { beforeAll, describe, expect, it } from "vitest";

import { authenticate, type AccessConfig } from "./auth";

const team = "https://sunny.cloudflareaccess.com";
const aud = "aud-tag-123";
const config: AccessConfig = { teamDomain: team, audience: aud, ownerEmails: "Owner@Example.com, boss@example.com" };

let keys: JWTVerifyGetKey;
let sign: (claims: Record<string, unknown>, options?: { audience?: string; issuer?: string; expires?: string }) => Promise<string>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  keys = createLocalJWKSet({ keys: [jwk] });
  sign = (claims, options = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(options.issuer ?? team)
      .setAudience(options.audience ?? aud)
      .setIssuedAt()
      .setExpirationTime(options.expires ?? "1h")
      .sign(privateKey);
});

const request = (headers: Record<string, string>, host = "kimonosunny.phlybi.io.vn") => ({ headers: new Headers(headers), host });

describe("admin authentication with Cloudflare Access", () => {
  it("accepts a valid Access token and gives owners their role", async () => {
    const token = await sign({ email: "owner@example.com" });
    expect(await authenticate(request({ "cf-access-jwt-assertion": token }), config, keys)).toEqual({
      email: "owner@example.com",
      role: "owner",
    });
    const staffToken = await sign({ email: "staff@example.com" });
    expect(await authenticate(request({ "cf-access-jwt-assertion": staffToken }), config, keys)).toEqual({
      email: "staff@example.com",
      role: "staff",
    });
  });

  it("reads the token from the CF_Authorization cookie too", async () => {
    const token = await sign({ email: "boss@example.com" });
    const user = await authenticate(request({ cookie: `theme=dark; CF_Authorization=${token}` }), config, keys);
    expect(user?.role).toBe("owner");
  });

  it("treats everyone Access lets in as an owner when no owners are listed", async () => {
    const token = await sign({ email: "staff@example.com" });
    const user = await authenticate(request({ "cf-access-jwt-assertion": token }), { ...config, ownerEmails: "" }, keys);
    expect(user?.role).toBe("owner");
  });

  it.each([
    ["no token", async () => ({})],
    ["a token for another application", async () => ({ "cf-access-jwt-assertion": await sign({ email: "owner@example.com" }, { audience: "other" }) })],
    ["a token from another team", async () => ({ "cf-access-jwt-assertion": await sign({ email: "owner@example.com" }, { issuer: "https://evil.cloudflareaccess.com" }) })],
    ["an expired token", async () => ({ "cf-access-jwt-assertion": await sign({ email: "owner@example.com" }, { expires: "-1m" }) })],
    ["a token without an email", async () => ({ "cf-access-jwt-assertion": await sign({ sub: "service-token" }) })],
    ["garbage", async () => ({ "cf-access-jwt-assertion": "not-a-jwt" })],
  ])("rejects %s", async (_label, headers) => {
    expect(await authenticate(request(await headers()), config, keys)).toBeNull();
  });

  it("lets the developer in on localhost while Access is not set up", async () => {
    expect(await authenticate(request({}, "localhost:3100"), {}, keys)).toEqual({ email: "dev@localhost", role: "owner" });
    expect(await authenticate(request({}, "127.0.0.1:8787"), {}, keys)).toEqual({ email: "dev@localhost", role: "owner" });
  });

  it("lets nobody in on a real domain while Access is not set up", async () => {
    expect(await authenticate(request({}), {}, keys)).toBeNull();
    expect(await authenticate(request({}, "kimonosunny.example.workers.dev"), {}, keys)).toBeNull();
  });

  it("never uses the localhost shortcut once Access is set up", async () => {
    expect(await authenticate(request({}, "localhost:3100"), config, keys)).toBeNull();
  });
});
