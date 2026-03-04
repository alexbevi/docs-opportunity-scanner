import { env } from "@/lib/env";

export interface FetchedPage {
  url: string;
  status: number;
  html: string;
  contentType: string;
  finalUrl: string;
  usedPlaywright: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchPageWithRetries(
  url: string,
  options: {
    retries?: number;
    crawlDelayMs?: number;
  } = {}
): Promise<FetchedPage> {
  const retries = options.retries ?? 2;
  let lastError: unknown;

  if ((options.crawlDelayMs ?? 0) > 0) {
    await sleep(options.crawlDelayMs ?? 0);
  }

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: "follow",
        headers: {
          "user-agent": "docs-opportunity-scanner/1.0"
        }
      });

      const html = await response.text();
      const contentType = response.headers.get("content-type") ?? "";

      if (response.status >= 500 && attempt < retries) {
        await sleep((attempt + 1) * 500);
        continue;
      }

      let usedPlaywright = false;
      let finalHtml = html;
      let finalUrl = response.url || url;

      if (shouldTryPlaywright(html, contentType) && env.PLAYWRIGHT_ENABLED === "true") {
        const fallback = await fetchWithPlaywright(url);
        if (fallback) {
          finalHtml = fallback.html;
          finalUrl = fallback.finalUrl;
          usedPlaywright = true;
        }
      }

      return {
        url,
        status: response.status,
        html: finalHtml,
        contentType,
        finalUrl,
        usedPlaywright
      };
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await sleep((attempt + 1) * 500);
      }
    }
  }

  throw new Error(`Failed to fetch ${url}: ${String(lastError)}`);
}

function shouldTryPlaywright(html: string, contentType: string): boolean {
  if (!contentType.includes("text/html")) {
    return false;
  }

  const stripped = html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, " ").trim();
  return stripped.length < 250;
}

async function fetchWithPlaywright(
  url: string
): Promise<
  | {
      html: string;
      finalUrl: string;
    }
  | null
> {
  try {
    const playwrightModuleName = "playwright";
    const playwright = (await import(playwrightModuleName)) as {
      chromium: {
        launch: (options: { headless: boolean }) => Promise<{
          newPage: () => Promise<{
            goto: (target: string, options: { waitUntil: string; timeout: number }) => Promise<void>;
            content: () => Promise<string>;
            url: () => string;
          }>;
          close: () => Promise<void>;
        }>;
      };
    };
    const browser = await playwright.chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
    const html = await page.content();
    const finalUrl = page.url();
    await browser.close();
    return {
      html,
      finalUrl
    };
  } catch {
    return null;
  }
}
