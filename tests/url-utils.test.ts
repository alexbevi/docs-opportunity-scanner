import { describe, expect, test } from "vitest";

import { isInternalUrl, normalizeSiteRoot, normalizeUrl, resolveLinkUrl } from "@/lib/utils/url";

describe("url utils", () => {
  test("normalizes common URL forms", () => {
    expect(normalizeUrl("https://docs.example.com/path/")).toBe("https://docs.example.com/path");
    expect(normalizeUrl("https://docs.example.com:443/path#frag")).toBe("https://docs.example.com/path");
  });

  test("resolves relative links", () => {
    expect(resolveLinkUrl("../next", "https://docs.example.com/a/b/c")).toBe("https://docs.example.com/a/next");
  });

  test("normalizes site roots with host + base path", () => {
    expect(normalizeSiteRoot("https://developers.llamaindex.ai/typescript/framework/")).toBe(
      "developers.llamaindex.ai/typescript/framework"
    );
    expect(normalizeSiteRoot("https://developers.llamaindex.ai/python/framework")).toBe(
      "developers.llamaindex.ai/python/framework"
    );
  });

  test("treats links as internal only when within the configured base path", () => {
    const root = "https://developers.openai.com/api/docs/guides/agents-sdk/";

    expect(isInternalUrl("https://developers.openai.com/api/docs/guides/agents-sdk/overview", root)).toBe(true);
    expect(isInternalUrl("https://developers.openai.com/api/docs/guides/agents-sdk", root)).toBe(true);
    expect(isInternalUrl("https://developers.openai.com/api/docs/guides", root)).toBe(false);
    expect(isInternalUrl("https://developers.openai.com/blog", root)).toBe(false);
  });
});
