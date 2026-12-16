// GET /api/search?url=<lien TikTok>
// Works as a Vercel serverless function and is reused by dev-server.js in local dev.

import { analyzeVideo } from "../lib/analyze.js";
import { UserError } from "../lib/tiktok.js";
import { allowRequest, clientIp } from "../lib/ratelimit.js";

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return send(res, 405, { error: "Méthode non autorisée." });
  }

  if (!allowRequest(clientIp(req))) {
    return send(res, 429, { error: "Trop de recherches d'un coup. Attends une minute puis réessaie." });
  }

  const url = new URL(req.url, "http://localhost").searchParams.get("url");
  if (!url) return send(res, 400, { error: "Colle un lien TikTok." });
  if (url.length > 500) return send(res, 400, { error: "Ce lien est trop long." });

  try {
    const result = await analyzeVideo(url);
    return send(res, 200, result);
  } catch (err) {
    if (err instanceof UserError) return send(res, err.status, { error: err.message });
    console.error("Erreur inattendue :", err);
    return send(res, 500, { error: "Une erreur est survenue. Réessaie dans un instant." });
  }
}
