import { ensureIndexes } from "@/lib/db/indexes";
import { ensureGlobalRuleset } from "@/lib/rules/defaults";

let initialized = false;

export async function ensureAppSetup(): Promise<void> {
  if (initialized) {
    return;
  }

  await ensureIndexes();
  await ensureGlobalRuleset();

  initialized = true;
}
