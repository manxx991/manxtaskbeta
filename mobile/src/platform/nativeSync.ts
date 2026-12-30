import type { SyncTransport } from '@manxtask/application/ports';
import { planNativeAuth } from './authMode';
import { createFakeNativeSyncRuntime } from './nativeFakeSync';
import {
  createFirebaseFirestore,
  createFirestoreSyncTransport,
} from './firestoreSyncTransport';
import { resolveNativeSyncMode, type NativeSyncMode } from './syncMode';
import type {
  FakeSyncControls,
  FakeSyncSummary,
  NativeSyncRuntime,
} from './syncRuntimeTypes';

export { resolveNativeSyncMode, type NativeSyncMode };
export type { FakeSyncControls, FakeSyncSummary, NativeSyncRuntime };

export function createNativeSyncRuntime(
  env: Record<string, string | undefined>,
  options: { dev: boolean },
): NativeSyncRuntime {
  const mode = resolveNativeSyncMode(env.EXPO_PUBLIC_SYNC_MODE, options.dev);
  if (mode === 'fake') return createFakeNativeSyncRuntime();

  if (mode === 'firebase') {
    const plan = planNativeAuth(env, { dev: options.dev });
    if (plan.kind === 'firebase') {
      let transportPromise: Promise<SyncTransport> | null = null;
      const getTransport = (): Promise<SyncTransport> => {
        if (!transportPromise) {
          transportPromise = (async () => {
            const setup = await createFirebaseFirestore({
              config: plan.config,
              emulator: plan.emulator,
            });
            return createFirestoreSyncTransport({ db: setup.db, sdk: setup.sdk });
          })().catch((error) => {
            transportPromise = null;
            throw error;
          });
        }
        return transportPromise;
      };
      const transport: SyncTransport = {
        push: async (ownerUid, operations, deviceId) =>
          (await getTransport()).push(ownerUid, operations, deviceId),
        pull: async (ownerUid, cursor) => (await getTransport()).pull(ownerUid, cursor),
        ack: async (ownerUid, operationIds) => {
          const inner = await getTransport();
          return inner.ack ? inner.ack(ownerUid, operationIds) : [];
        },
      };
      return {
        mode: 'firebase',
        transport,
        fakeControls: null,
        description: plan.emulator ? 'Firebase Firestore (Auth Emulator + Firestore Emulator)' : 'Firebase Firestore',
      };
    }
    return {
      mode: 'none',
      transport: null,
      fakeControls: null,
      description:
        plan.kind === 'error' ? plan.error : 'Konfigurasi Firebase untuk Firestore belum lengkap.',
    };
  }

  return {
    mode: 'none',
    transport: null,
    fakeControls: null,
    description: 'Sinkronisasi cloud belum tersedia.',
  };
}
