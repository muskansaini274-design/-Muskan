import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { storeSettings } from '../db/schema.ts';
import {
  DEFAULT_STOREFRONT_CONFIG,
  mergeStorefrontConfig,
  StorefrontConfig,
} from './storefrontConfig.ts';

export const STOREFRONT_CONFIG_KEY = 'storefront_config';

export async function getStorefrontConfig(): Promise<StorefrontConfig> {
  try {
    const rows = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.key, STOREFRONT_CONFIG_KEY))
      .limit(1);

    if (rows.length === 0) {
      return { ...DEFAULT_STOREFRONT_CONFIG };
    }
    const parsed = JSON.parse(rows[0].value);
    return mergeStorefrontConfig(parsed);
  } catch {
    return { ...DEFAULT_STOREFRONT_CONFIG };
  }
}

export async function saveStorefrontConfig(nextConfig: StorefrontConfig): Promise<StorefrontConfig> {
  const sanitized = mergeStorefrontConfig(nextConfig);
  const serialized = JSON.stringify(sanitized);

  await db
    .insert(storeSettings)
    .values({ key: STOREFRONT_CONFIG_KEY, value: serialized })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: serialized, updatedAt: new Date() },
    });

  return sanitized;
}
