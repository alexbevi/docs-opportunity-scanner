import { normalizeUrl } from "@/lib/utils/url";

export interface RobotsRules {
  disallow: string[];
  allow: string[];
  crawlDelaySeconds: number | null;
  sitemaps: string[];
}

function parseRobotsContent(content: string): RobotsRules {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, "").trim())
    .filter(Boolean);

  const rules: RobotsRules = {
    disallow: [],
    allow: [],
    crawlDelaySeconds: null,
    sitemaps: []
  };

  let appliesToUs = false;

  for (const line of lines) {
    const [rawKey, ...rawValueParts] = line.split(":");
    if (!rawKey || rawValueParts.length === 0) {
      continue;
    }

    const key = rawKey.trim().toLowerCase();
    const value = rawValueParts.join(":").trim();

    if (key === "sitemap") {
      if (value) {
        rules.sitemaps.push(value);
      }
      continue;
    }

    if (key === "user-agent") {
      const agent = value.toLowerCase();
      appliesToUs = agent === "*" || agent.includes("docs-opportunity-scanner");
      continue;
    }

    if (!appliesToUs) {
      continue;
    }

    if (key === "disallow" && value) {
      rules.disallow.push(value);
    } else if (key === "allow" && value) {
      rules.allow.push(value);
    } else if (key === "crawl-delay") {
      const parsed = Number(value);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        rules.crawlDelaySeconds = parsed;
      }
    }
  }

  return rules;
}

export async function fetchRobotsRules(baseUrl: string): Promise<RobotsRules> {
  let robotsUrl: string;
  try {
    const base = new URL(baseUrl);
    robotsUrl = `${base.origin}/robots.txt`;
  } catch {
    return {
      disallow: [],
      allow: [],
      crawlDelaySeconds: null,
      sitemaps: []
    };
  }

  try {
    const response = await fetch(robotsUrl, {
      headers: {
        "user-agent": "docs-opportunity-scanner/1.0"
      }
    });

    if (!response.ok) {
      return {
        disallow: [],
        allow: [],
        crawlDelaySeconds: null,
        sitemaps: []
      };
    }

    const body = await response.text();
    return parseRobotsContent(body);
  } catch {
    return {
      disallow: [],
      allow: [],
      crawlDelaySeconds: null,
      sitemaps: []
    };
  }
}

function matchesRule(path: string, rulePath: string): boolean {
  if (!rulePath) {
    return false;
  }

  if (rulePath === "/") {
    return true;
  }

  const escaped = rulePath
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  const regex = new RegExp(`^${escaped}`);
  return regex.test(path);
}

export function isAllowedByRobots(url: string, rules: RobotsRules): boolean {
  try {
    const parsed = new URL(normalizeUrl(url));
    const path = parsed.pathname;

    const bestAllow = rules.allow
      .filter((rule) => matchesRule(path, rule))
      .sort((a, b) => b.length - a.length)[0];
    const bestDisallow = rules.disallow
      .filter((rule) => matchesRule(path, rule))
      .sort((a, b) => b.length - a.length)[0];

    if (!bestDisallow) {
      return true;
    }

    if (!bestAllow) {
      return false;
    }

    return bestAllow.length >= bestDisallow.length;
  } catch {
    return false;
  }
}
