import { describe, expect, test } from "vitest";

import { normalizeUrl, resolveLinkUrl } from "@/lib/utils/url";

describe("url utils", () => {
  test("normalizes common URL forms", () => {
    expect(normalizeUrl("https://docs.example.com/path/")).toBe("https://docs.example.com/path");
    expect(normalizeUrl("https://docs.example.com:443/path#frag")).toBe("https://docs.example.com/path");
  });

  test("resolves relative links", () => {
    expect(resolveLinkUrl("../next", "https://docs.example.com/a/b/c")).toBe("https://docs.example.com/a/next");
  });
});
