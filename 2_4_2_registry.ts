// lib/platforms/registry.ts
import { MarketplaceAdapter } from "./types";
import { WbAdapter } from "./adapters/wb";
import { FakeAdapter } from "./adapters/fake";

const registry: Record<string, MarketplaceAdapter> = {
  wb: new WbAdapter(),
  fake: new FakeAdapter(),
};

export function getAdapter(platform: string): MarketplaceAdapter {
  const adapter = registry[platform];
  if (!adapter) throw new Error(`No adapter registered for platform: ${platform}`);
  return adapter;
}
