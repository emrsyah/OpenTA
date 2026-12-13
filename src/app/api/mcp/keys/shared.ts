/** Keys hold secrets in transit: never cache these responses. */
export const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Browsers send Sec-Fetch-Site on every fetch. A mutating request from another site is
 * refused outright (on top of SameSite=Lax cookies and the JSON content type).
 */
export function crossSite(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && site !== "none";
}
