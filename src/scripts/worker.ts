import { runWorkerLoop } from "@/lib/worker/runner";

runWorkerLoop().catch((error) => {
  console.error("Worker crashed", error);
  process.exit(1);
});
