import { URL } from "node:url";

export function normalizeBaseUrl(raw: string): string {
  const parsed = new URL(raw);
  parsed.hash = "";
  if (!parsed.pathname || parsed.pathname === "") {
    parsed.pathname = "/";
  }
  if (parsed.pathname !== "/" && parsed.pathname.endsWith("/")) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }
  return parsed.toString();
}

export function normalizeHost(raw: string): string {
  const parsed = new URL(raw);
  return parsed.host.toLowerCase();
}

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") {
    return "/";
  }

  const normalized = pathname.replace(/\/+$/, "");
  return normalized || "/";
}

export function getBasePath(raw: string): string {
  const parsed = new URL(raw);
  return normalizePathname(parsed.pathname);
}

export function normalizeSiteRoot(raw: string): string {
  const parsed = new URL(normalizeBaseUrl(raw));
  const host = parsed.host.toLowerCase();
  const path = normalizePathname(parsed.pathname);
  return `${host}${path}`;
}

export function normalizeUrl(raw: string): string {
  const parsed = new URL(raw);
  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  if ((parsed.protocol === "http:" && parsed.port === "80") || (parsed.protocol === "https:" && parsed.port === "443")) {
    parsed.port = "";
  }
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, "");
  }
  return parsed.toString();
}

export function isInternalUrl(candidate: string, baseUrl: string): boolean {
  try {
    const parsedCandidate = new URL(candidate);
    const parsedBase = new URL(baseUrl);
    if (parsedCandidate.host.toLowerCase() !== parsedBase.host.toLowerCase()) {
      return false;
    }

    const basePath = normalizePathname(parsedBase.pathname);
    const candidatePath = normalizePathname(parsedCandidate.pathname);

    if (basePath === "/") {
      return true;
    }

    return candidatePath === basePath || candidatePath.startsWith(`${basePath}/`);
  } catch {
    return false;
  }
}

export function resolveLinkUrl(href: string, baseUrl: string): string | null {
  if (!href || href.startsWith("mailto:") || href.startsWith("javascript:") || href.startsWith("tel:")) {
    return null;
  }

  try {
    return normalizeUrl(new URL(href, baseUrl).toString());
  } catch {
    return null;
  }
}

export function getPathPrefix(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length === 0) {
      return "/";
    }
    return `/${parts[0]}`;
  } catch {
    return "/";
  }
}
