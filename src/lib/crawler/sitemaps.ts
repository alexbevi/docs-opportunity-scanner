import { XMLParser } from "fast-xml-parser";

import { normalizeUrl, isInternalUrl } from "@/lib/utils/url";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  trimValues: true
});

type SitemapDiscoveryResult = {
  urls: string[];
  crawledSitemaps: string[];
};

export interface SitemapDiscoveryProgress {
  sitemapUrl: string;
  visitedSitemaps: number;
  queuedSitemaps: number;
  discoveredUrls: number;
}

interface SitemapDiscoveryOptions {
  onProgress?: (progress: SitemapDiscoveryProgress) => Promise<void> | void;
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function extractLoc(node: unknown): string | null {
  if (!node || typeof node !== "object") {
    return null;
  }

  const record = node as Record<string, unknown>;
  const loc = record.loc;

  if (typeof loc === "string") {
    return loc;
  }

  return null;
}

async function fetchXml(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "user-agent": "docs-opportunity-scanner/1.0"
      }
    });

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("xml") && !contentType.includes("text")) {
      return null;
    }

    return await response.text();
  } catch {
    return null;
  }
}

export async function discoverSitemapUrls(
  baseUrl: string,
  robotsSitemaps: string[],
  maxPages: number,
  options: SitemapDiscoveryOptions = {}
): Promise<SitemapDiscoveryResult> {
  const discoveredPageUrls = new Set<string>();
  const visitedSitemaps = new Set<string>();
  const sitemapQueue: string[] = [];

  for (const robotsSitemap of robotsSitemaps) {
    try {
      sitemapQueue.push(normalizeUrl(robotsSitemap));
    } catch {
      // Ignore malformed URLs.
    }
  }

  try {
    const base = new URL(baseUrl);
    sitemapQueue.push(normalizeUrl(`${base.origin}/sitemap.xml`));
    sitemapQueue.push(normalizeUrl(`${base.origin}/sitemap_index.xml`));
  } catch {
    // no-op
  }

  while (sitemapQueue.length > 0 && discoveredPageUrls.size < maxPages) {
    const sitemapUrl = sitemapQueue.shift();
    if (!sitemapUrl || visitedSitemaps.has(sitemapUrl)) {
      continue;
    }

    visitedSitemaps.add(sitemapUrl);

    const xml = await fetchXml(sitemapUrl);
    if (!xml) {
      if (options.onProgress) {
        await options.onProgress({
          sitemapUrl,
          visitedSitemaps: visitedSitemaps.size,
          queuedSitemaps: sitemapQueue.length,
          discoveredUrls: discoveredPageUrls.size
        });
      }
      continue;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = xmlParser.parse(xml);
    } catch {
      if (options.onProgress) {
        await options.onProgress({
          sitemapUrl,
          visitedSitemaps: visitedSitemaps.size,
          queuedSitemaps: sitemapQueue.length,
          discoveredUrls: discoveredPageUrls.size
        });
      }
      continue;
    }

    const sitemapIndex = parsed.sitemapindex as { sitemap?: unknown } | undefined;
    if (sitemapIndex) {
      const childSitemaps = asArray(sitemapIndex.sitemap)
        .map(extractLoc)
        .filter((loc): loc is string => typeof loc === "string");
      for (const childSitemap of childSitemaps) {
        try {
          sitemapQueue.push(normalizeUrl(childSitemap));
        } catch {
          // Ignore malformed URLs.
        }
      }

      if (options.onProgress) {
        await options.onProgress({
          sitemapUrl,
          visitedSitemaps: visitedSitemaps.size,
          queuedSitemaps: sitemapQueue.length,
          discoveredUrls: discoveredPageUrls.size
        });
      }
      continue;
    }

    const urlset = parsed.urlset as { url?: unknown } | undefined;
    if (urlset) {
      const pageUrls = asArray(urlset.url)
        .map(extractLoc)
        .filter((loc): loc is string => typeof loc === "string");

      for (const pageUrl of pageUrls) {
        try {
          const normalized = normalizeUrl(pageUrl);
          if (isInternalUrl(normalized, baseUrl)) {
            discoveredPageUrls.add(normalized);
          }
        } catch {
          // Ignore malformed URLs.
        }

        if (discoveredPageUrls.size >= maxPages) {
          break;
        }
      }
    }

    if (options.onProgress) {
      await options.onProgress({
        sitemapUrl,
        visitedSitemaps: visitedSitemaps.size,
        queuedSitemaps: sitemapQueue.length,
        discoveredUrls: discoveredPageUrls.size
      });
    }
  }

  return {
    urls: Array.from(discoveredPageUrls),
    crawledSitemaps: Array.from(visitedSitemaps)
  };
}
