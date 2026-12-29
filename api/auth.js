import { createHash, randomBytes } from "node:crypto";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  const client_id = process.env.GITHUB_CLIENT_ID;
  if (!client_id || !process.env.GITHUB_CLIENT_SECRET) {
    return res.status(503).send("Sign-in unavailable");
  }

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const params = new URLSearchParams({
    client_id,
    redirect_uri: "https://sovazone.vercel.app/api/callback",
    scope: "public_repo",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256"
  });
  // The callback is a top-level navigation back from GitHub.
  res.setHeader("Set-Cookie", "__Host-sz-login=" + state + "." + verifier +
    "; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax");
  return res.redirect(302, "https://github.com/login/oauth/authorize?" + params);
}
