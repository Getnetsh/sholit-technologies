export function siteUrl(): URL | undefined {
  if (!process.env.SHOLIT_SITE_URL) return;
  try {
    const url = new URL(process.env.SHOLIT_SITE_URL);
    if (url.protocol === "https:" || url.protocol === "http:") return new URL(url.origin);
  } catch {
    // Site metadata stays relative until a valid public URL is configured.
  }
}
