import { buildCatalog } from "../domain/catalog.js";
import { readConfiguredConnections } from "../infrastructure/config-sources.js";

export async function scanCatalog(options = {}) {
  const { connections, diagnostics } = await readConfiguredConnections(options);
  return buildCatalog(connections, diagnostics, options.generatedAt || new Date());
}
