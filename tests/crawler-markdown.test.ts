import { describe, expect, test } from "vitest";

import { htmlToMarkdown } from "@/lib/crawler/markdown";

describe("htmlToMarkdown", () => {
  test("handles modern nested CSS in style tags without throwing", async () => {
    const html = `
      <!doctype html>
      <html lang="en">
        <head>
          <title>Nested CSS</title>
          <style>
            .stl-algolia-search {
              .icon-search {
                display: inline;
              }
            }
          </style>
        </head>
        <body>
          <main>
            <h1>Agents SDK</h1>
            <p>Build with the agents sdk.</p>
          </main>
        </body>
      </html>
    `;

    const result = await htmlToMarkdown(html, "https://developers.openai.com/api/docs/guides/agents-sdk/");

    expect(result.language).toBe("en");
    expect(result.title.toLowerCase()).toContain("nested css");
    expect(result.markdown.toLowerCase()).toContain("agents sdk");
  });
});
