import { load } from "cheerio";

import { discoverSitemapUrls } from "@/lib/crawler/sitemaps";
import { env } from "@/lib/env";
import { isInternalUrl, normalizeUrl, resolveLinkUrl } from "@/lib/utils/url";

export type DiscoveryProgressStage = "sitemap" | "crawl" | "complete";

export interface DiscoveryProgress {
  stage: DiscoveryProgressStage;
  discoveredCount: number;
  currentUrl?: string;
  visitedSitemaps?: number;
  queuedSitemaps?: number;
  visitedPages?: number;
  queuedPages?: number;
  sitemapCount?: number;
  crawlCount?: number;
}

export interface DiscoveryOptions {
  baseUrl: string;
  maxPages: number;
  maxRunMinutes: number;
  onProgress?: (progress: DiscoveryProgress) => Promise<void> | void;
}

export interface DiscoveryResult {
  urls: string[];
  sources: {
    sitemapCount: number;
    crawlCount: number;
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function emitDiscoveryProgress(
  onProgress: DiscoveryOptions["onProgress"],
  progress: DiscoveryProgress
): Promise<void> {
  if (!onProgress) {
    return;
  }
  await onProgress(progress);
}

async function crawlFallback(
  baseUrl: string,
  maxPages: number,
  maxRunMinutes: number,
  onProgress: DiscoveryOptions["onProgress"]
): Promise<string[]> {
  const visited = new Set<string>();
  const discovered = new Set<string>();
  const seen = new Set<string>();
  const queue: string[] = [];

  const startedAt = Date.now();
  const maxRunMs = maxRunMinutes * 60 * 1000;
  const crawlDelayMs = Math.ceil(1000 / Math.max(env.RATE_LIMIT_PER_SECOND, 0.1));

  let seed: string;
  try {
    seed = normalizeUrl(baseUrl);
  } catch {
    return [];
  }

  queue.push(seed);
  seen.add(seed);
  await emitDiscoveryProgress(onProgress, {
    stage: "crawl",
    discoveredCount: discovered.size,
    visitedPages: visited.size,
    queuedPages: queue.length,
    currentUrl: seed
  });

  while (queue.length > 0 && discovered.size < maxPages) {
    if (Date.now() - startedAt > maxRunMs) {
      break;
    }

    const currentUrl = queue.shift();
    if (!currentUrl || visited.has(currentUrl)) {
      continue;
    }

    if (!isInternalUrl(currentUrl, baseUrl)) {
      await emitDiscoveryProgress(onProgress, {
        stage: "crawl",
        discoveredCount: discovered.size,
        visitedPages: visited.size,
        queuedPages: queue.length,
        currentUrl
      });
      continue;
    }

    visited.add(currentUrl);

    try {
      const response = await fetch(currentUrl, {
        headers: {
          "user-agent": "docs-opportunity-scanner/1.0"
        }
      });

      if (!response.ok) {
        await emitDiscoveryProgress(onProgress, {
          stage: "crawl",
          discoveredCount: discovered.size,
          visitedPages: visited.size,
          queuedPages: queue.length,
          currentUrl
        });
        await sleep(crawlDelayMs);
        continue;
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("text/html")) {
        await emitDiscoveryProgress(onProgress, {
          stage: "crawl",
          discoveredCount: discovered.size,
          visitedPages: visited.size,
          queuedPages: queue.length,
          currentUrl
        });
        await sleep(crawlDelayMs);
        continue;
      }

      const html = await response.text();
      discovered.add(currentUrl);

      const $ = load(html);
      $("a[href]").each((_, element) => {
        const href = $(element).attr("href");
        if (!href) {
          return;
        }

        const resolved = resolveLinkUrl(href, currentUrl);
        if (!resolved) {
          return;
        }

        if (!isInternalUrl(resolved, baseUrl)) {
          return;
        }

        if (visited.has(resolved)) {
          return;
        }

        if (seen.has(resolved)) {
          return;
        }

        seen.add(resolved);
        queue.push(resolved);
      });

      await emitDiscoveryProgress(onProgress, {
        stage: "crawl",
        discoveredCount: discovered.size,
        visitedPages: visited.size,
        queuedPages: queue.length,
        currentUrl
      });
      await sleep(crawlDelayMs);
    } catch {
      await emitDiscoveryProgress(onProgress, {
        stage: "crawl",
        discoveredCount: discovered.size,
        visitedPages: visited.size,
        queuedPages: queue.length,
        currentUrl
      });
      await sleep(crawlDelayMs);
    }
  }

  return Array.from(discovered);
}

export async function discoverDocsUrls(options: DiscoveryOptions): Promise<DiscoveryResult> {
  const sitemapResult = await discoverSitemapUrls(options.baseUrl, [], options.maxPages, {
    onProgress: async (progress) => {
      await emitDiscoveryProgress(options.onProgress, {
        stage: "sitemap",
        discoveredCount: progress.discoveredUrls,
        currentUrl: progress.sitemapUrl,
        visitedSitemaps: progress.visitedSitemaps,
        queuedSitemaps: progress.queuedSitemaps
      });
    }
  });

  const sitemapUrls = sitemapResult.urls.filter((url) => isInternalUrl(url, options.baseUrl));

  const remainingCapacity = Math.max(0, options.maxPages - sitemapUrls.length);

  let fallbackUrls: string[] = [];
  if (sitemapUrls.length === 0 || (sitemapUrls.length < options.maxPages * 0.2 && remainingCapacity > 0)) {
    fallbackUrls = await crawlFallback(
      options.baseUrl,
      remainingCapacity > 0 ? remainingCapacity : options.maxPages,
      options.maxRunMinutes,
      options.onProgress
    );
  }

  const merged = Array.from(new Set([...sitemapUrls, ...fallbackUrls]))
    .filter((url) => isInternalUrl(url, options.baseUrl))
    .slice(0, options.maxPages);

  await emitDiscoveryProgress(options.onProgress, {
    stage: "complete",
    discoveredCount: merged.length,
    sitemapCount: sitemapUrls.length,
    crawlCount: fallbackUrls.length
  });

  return {
    urls: merged,
    sources: {
      sitemapCount: sitemapUrls.length,
      crawlCount: fallbackUrls.length
    }
  };
}
