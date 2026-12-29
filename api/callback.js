import { randomBytes } from "node:crypto";

const editorOrigin = "https://sovazone.com";
const policy = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Content-Security-Policy", policy);
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }

  const {code, state} = req.query || {};
  const session = /(?:^|;\s*)__Host-sz-login=([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{64})(?:;|$)/.exec(req.headers.cookie || "");
  if (!session || state !== session[1] || typeof code !== "string" || !code) {
    return res.status(400).send("Restart sign-in");
  }
  res.setHeader("Set-Cookie", "__Host-sz-login=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax");
  const {GITHUB_CLIENT_ID: client_id, GITHUB_CLIENT_SECRET: client_secret} = process.env;
  if (!client_id || !client_secret) return res.status(503).send("Sign-in unavailable");

  let token;
  try {
    const reply = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {Accept: "application/json", "Content-Type": "application/json"},
      body: JSON.stringify({client_id, client_secret, code, code_verifier: session[2],
        redirect_uri: "https://sovazone.vercel.app/api/callback"})
    });
    if (!reply.ok) return res.status(502).send("Sign-in unavailable");
    const data = await reply.json();
    if (!data || typeof data.access_token !== "string" || !data.access_token) {
      return res.status(400).send("Restart sign-in");
    }
    token = data.access_token;
  } catch {
    return res.status(502).send("Sign-in unavailable");
  }

  // Preserve Decap's handshake. Only the original editor window receives the response.
  const message = JSON.stringify("authorization:github:success:" +
    JSON.stringify({token, provider: "github"})).replace(/</g, "\\u003c");
  const nonce = randomBytes(24).toString("base64url");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy", policy + "; script-src 'nonce-" + nonce + "'");
  return res.status(200).send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Sign-in</title></head>
<body><script nonce="${nonce}">
(() => {
  const editor = window.opener;
  if (!editor) return;
  const origin = ${JSON.stringify(editorOrigin)};
  function receive(event) {
    if (event.source !== editor || event.origin !== origin || event.data !== "authorizing:github") return;
    window.removeEventListener("message", receive);
    editor.postMessage(${message}, origin);
  }
  window.addEventListener("message", receive);
  window.setTimeout(() => window.removeEventListener("message", receive), 30000);
  editor.postMessage("authorizing:github", origin);
})();
</script></body></html>`);
}
