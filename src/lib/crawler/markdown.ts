import TurndownService from "turndown";
import { JSDOM, VirtualConsole } from "jsdom";
import { Readability } from "@mozilla/readability";
import { load } from "cheerio";

import { env } from "@/lib/env";
import { normalizeWhitespace } from "@/lib/utils/text";

function normalizeMarkdown(markdown: string): string {
  return markdown
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripInlineStyles(html: string): string {
  return html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
}

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced"
});

function extractMainHtml(html: string, url: string): { title: string; contentHtml: string; language: string } {
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => {
    const message = error?.message ?? String(error);
    if (message.includes("Could not parse CSS stylesheet")) {
      return;
    }
    console.warn(`[crawler] JSDOM parse warning for ${url}: ${message}`);
  });

  const dom = new JSDOM(stripInlineStyles(html), { url, virtualConsole });
  const document = dom.window.document;
  const lang = document.documentElement.lang || "unknown";

  const reader = new Readability(document);
  const article = reader.parse();

  const title = article?.title || document.title || url;
  const contentHtml = article?.content || document.body?.innerHTML || html;

  return {
    title: normalizeWhitespace(title),
    contentHtml,
    language: lang.toLowerCase()
  };
}

function cleanHtmlForMarkdown(html: string): string {
  const $ = load(html);
  $("script, style, noscript, iframe, svg, footer, nav, aside").remove();
  return $.html();
}

async function tryCloudflareMarkdown(url: string, html: string): Promise<string | null> {
  if (!env.CLOUDFLARE_MARKDOWN_URL) {
    return null;
  }

  try {
    const response = await fetch(env.CLOUDFLARE_MARKDOWN_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.CLOUDFLARE_API_TOKEN ? { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` } : {})
      },
      body: JSON.stringify({
        url,
        html
      })
    });

    if (!response.ok) {
      return null;
    }

    const parsed = (await response.json()) as { markdown?: string };
    if (typeof parsed.markdown === "string" && parsed.markdown.trim().length > 0) {
      return parsed.markdown;
    }

    return null;
  } catch {
    return null;
  }
}

export async function htmlToMarkdown(
  html: string,
  url: string
): Promise<{ markdown: string; title: string; language: string }> {
  const { title, contentHtml, language } = extractMainHtml(html, url);
  const cleaned = cleanHtmlForMarkdown(contentHtml);

  const cloudflareMarkdown = await tryCloudflareMarkdown(url, cleaned);
  if (cloudflareMarkdown) {
    return {
      markdown: normalizeMarkdown(cloudflareMarkdown),
      title,
      language
    };
  }

  const markdown = turndown.turndown(cleaned);

  return {
    markdown: normalizeMarkdown(markdown),
    title,
    language
  };
}

export function normalizeLanguage(language: string, url: string): string {
  const normalized = language.toLowerCase();
  if (normalized.startsWith("en")) {
    return "en";
  }

  try {
    const path = new URL(url).pathname.toLowerCase();
    if (/(\/|^)(en|en-us|english)(\/|$)/.test(path)) {
      return "en";
    }
  } catch {
    // no-op
  }

  if (!normalized || normalized === "unknown") {
    return "en";
  }

  return normalized;
}
