const READ_RPCS = new Set([
  "search_admin_clients", "search_agenda_clients", "get_agenda_client_labels",
  "get_app_access_status", "get_public_payment_settings", "has_role", "system_health",
]);

let previewDepth = 0;

export function beginAdminPreview() {
  previewDepth += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    previewDepth = Math.max(0, previewDepth - 1);
  };
}

export function isPreviewRequestAllowed(url: string, method: string): boolean {
  const path = new URL(url).pathname;
  if (method === "GET" || method === "HEAD") return true;
  // Keep the real master's session alive; never permit login/logout in a preview.
  if (path === "/auth/v1/token") return new URL(url).searchParams.get("grant_type") === "refresh_token";
  return path.startsWith("/rest/v1/rpc/") && READ_RPCS.has(path.slice("/rest/v1/rpc/".length));
}

export const adminPreviewFetch: typeof fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (previewDepth > 0 && !isPreviewRequestAllowed(url, method)) {
    return new Response(JSON.stringify({ message: "A visualização é somente leitura.", code: "PREVIEW_READ_ONLY" }), {
      status: 403, headers: { "Content-Type": "application/json" },
    });
  }
  return fetch(input, init);
};