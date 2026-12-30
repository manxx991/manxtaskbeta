import type { SyncTransport } from '@manxtask/application/ports';
import type { NativeSyncMode } from './syncMode';

export interface FakeSyncSummary {
  operations: number;
  entities: number;
  conflicts: number;
  collections: Record<string, number>;
}

export interface FakeSyncControls {
  isOffline(): boolean;
  setOffline(value: boolean): Promise<void>;
  failNextPush(code: string): Promise<void>;
  injectRemoteTaskEdit(ownerUid: string): Promise<{ entityId: string; title: string } | null>;
  summary(ownerUid: string): Promise<FakeSyncSummary>;
  reset(): Promise<void>;
}

export interface NativeSyncRuntime {
  mode: NativeSyncMode;
  transport: SyncTransport | null;
  fakeControls: FakeSyncControls | null;
  description: string;
}
