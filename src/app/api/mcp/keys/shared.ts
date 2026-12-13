/** Keys hold secrets in transit: never cache these responses. */
export const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Refuse mutating requests that could come from another site. Browsers send
 * Sec-Fetch-Site on every fetch; on top of that, bodies must be JSON, which a plain HTML
 * form cannot send, and the session cookie is SameSite=Lax.
 */
export function crossSite(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin" && site !== "none") return true;
  if (req.method === "POST" || req.method === "PATCH") {
    const type = req.headers.get("content-type") ?? "";
    return !type.toLowerCase().startsWith("application/json");
  }
  return false;
}
