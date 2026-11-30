export function approvedExternalRedirect(destination: string): Response {
  let target: URL;
  try {
    target = new URL(destination);
  } catch {
    return new Response("Approved destination is invalid", { status: 503 });
  }

  if (target.protocol !== "https:" || target.username || target.password) {
    return new Response("Approved destination is invalid", { status: 503 });
  }

  return Response.redirect(target, 307);
}
