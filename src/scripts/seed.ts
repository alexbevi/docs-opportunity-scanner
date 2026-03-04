import { ensureIndexes } from "@/lib/db/indexes";
import { getSitesCollection } from "@/lib/db/collections";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";
import { normalizeBaseUrl, normalizeSiteRoot } from "@/lib/utils/url";
import { DEFAULT_MAX_PAGES, DEFAULT_MAX_RUN_MINUTES } from "@/lib/constants";

async function main(): Promise<void> {
  await ensureIndexes();
  await ensureGlobalRuleset();

  const sites = await getSitesCollection();

  const sampleUrl = normalizeBaseUrl("https://docs.langchain.com");
  const existing = await sites.findOne({ normalizedRoot: normalizeSiteRoot(sampleUrl) });

  if (!existing) {
    await sites.insertOne({
      name: "LangChain Docs",
      baseUrl: sampleUrl,
      normalizedRoot: normalizeSiteRoot(sampleUrl),
      status: "active",
      robotsPolicy: "respect",
      scheduleCron: null,
      maxPages: DEFAULT_MAX_PAGES,
      maxRunMinutes: DEFAULT_MAX_RUN_MINUTES,
      languageScope: "en",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastRunAt: null
    });
  }
  console.log("Seed complete");
}

main().catch((error) => {
  console.error("Seed failed", error);
  process.exit(1);
});
