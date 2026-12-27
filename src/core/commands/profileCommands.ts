import type { AppState, StudentType } from '../types';

import { DomainRuleError } from '../errors';

export interface ProfileInput {
  displayName: string;
  studentType: StudentType;
}

export function saveProfile(state: AppState, uid: string, input: ProfileInput, nowIso: string): AppState {
  const displayName = input.displayName.trim();
  if (!displayName) {
    throw new DomainRuleError('Nama panggilan perlu diisi');
  }
  return {
    ...state,
    users: state.users.map((u) => (u.id === uid ? { ...u, displayName, studentType: input.studentType, updatedAt: nowIso } : u)),
  };
}
