import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { discoverSitemapUrls } from "@/lib/crawler/sitemaps";

const originalFetch = global.fetch;

describe("sitemap discovery", () => {
  beforeEach(() => {
    global.fetch = vi.fn(async (url: string | URL | Request) => {
      const value = String(url);
      if (value.endsWith("/sitemap.xml")) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
          <sitemapindex>
            <sitemap><loc>https://docs.example.com/sitemap-pages.xml</loc></sitemap>
          </sitemapindex>`,
          {
            status: 200,
            headers: { "content-type": "application/xml" }
          }
        );
      }

      if (value.endsWith("/sitemap-pages.xml")) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
          <urlset>
            <url><loc>https://docs.example.com/page-a</loc></url>
            <url><loc>https://docs.example.com/page-b</loc></url>
            <url><loc>https://external.example.org/offsite</loc></url>
          </urlset>`,
          {
            status: 200,
            headers: { "content-type": "application/xml" }
          }
        );
      }

      return new Response("", { status: 404, headers: { "content-type": "text/plain" } });
    }) as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test("loads internal URLs from sitemap index", async () => {
    const result = await discoverSitemapUrls("https://docs.example.com", [], 100);

    expect(result.urls).toContain("https://docs.example.com/page-a");
    expect(result.urls).toContain("https://docs.example.com/page-b");
    expect(result.urls.some((url) => url.includes("external.example.org"))).toBe(false);
  });

  test("keeps only forward URLs under the configured base path", async () => {
    global.fetch = vi.fn(async (url: string | URL | Request) => {
      const value = String(url);
      if (value.endsWith("/sitemap.xml")) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
          <sitemapindex>
            <sitemap><loc>https://developers.llamaindex.ai/sitemap-pages.xml</loc></sitemap>
          </sitemapindex>`,
          {
            status: 200,
            headers: { "content-type": "application/xml" }
          }
        );
      }

      if (value.endsWith("/sitemap-pages.xml")) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>
          <urlset>
            <url><loc>https://developers.llamaindex.ai/python/framework</loc></url>
            <url><loc>https://developers.llamaindex.ai/python/framework/getting-started</loc></url>
            <url><loc>https://developers.llamaindex.ai/python</loc></url>
            <url><loc>https://developers.llamaindex.ai/typescript/framework</loc></url>
          </urlset>`,
          {
            status: 200,
            headers: { "content-type": "application/xml" }
          }
        );
      }

      return new Response("", { status: 404, headers: { "content-type": "text/plain" } });
    }) as typeof fetch;

    const result = await discoverSitemapUrls("https://developers.llamaindex.ai/python/framework", [], 100);

    expect(result.urls).toContain("https://developers.llamaindex.ai/python/framework");
    expect(result.urls).toContain("https://developers.llamaindex.ai/python/framework/getting-started");
    expect(result.urls).not.toContain("https://developers.llamaindex.ai/python");
    expect(result.urls).not.toContain("https://developers.llamaindex.ai/typescript/framework");
  });
});
