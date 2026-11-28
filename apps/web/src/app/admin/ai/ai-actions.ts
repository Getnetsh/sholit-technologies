"use server";

import { analyze } from "./ai-client";
import type { AnalysisKind } from "./ai-validation";

export async function analyzeAction(
  kind: AnalysisKind,
  id: string,
  external: boolean,
) {
  return analyze(kind, id, external);
}
