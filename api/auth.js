export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Robots-Tag", "noindex");
  const client_id = process.env.GITHUB_CLIENT_ID;
  const redirect_uri = "https://sovazone.vercel.app/api/callback";

  const url =
    "https://github.com/login/oauth/authorize" +
    `?client_id=${client_id}` +
    `&scope=repo` +
    `&redirect_uri=${encodeURIComponent(redirect_uri)}`;

  res.redirect(url);
}
