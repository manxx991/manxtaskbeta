import * as Crypto from 'expo-crypto';
import type { IdGenerator } from '@manxtask/application/ports';

/**
 * Native IdGenerator backed by expo-crypto (UUID v4 from the platform CSPRNG).
 * Shared core's `uid()` fallback uses Math.random when crypto.randomUUID is absent,
 * so native code never relies on that fallback for entity IDs.
 */
export const nativeIdGenerator: IdGenerator = {
  next: () => Crypto.randomUUID(),
};
