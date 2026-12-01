/**
 * Where to go after login: only the path + query of `value`, so the redirect always stays on this
 * site (no open redirect). Anything odd, or the login page itself, falls back to "/".
 */
export function safeCallbackPath(value: unknown): string {
  if (typeof value !== "string" || value === "") return "/";
  let url: URL;
  try {
    url = new URL(value, "http://local.invalid");
  } catch {
    return "/";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "/";
  const path = url.pathname + url.search;
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return "/";
  if (/^\/login(\/|\?|$)/.test(path)) return "/";
  return path;
}
