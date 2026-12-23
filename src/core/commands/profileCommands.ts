import type { AppState, StudentType } from '../types';

export interface ProfileInput {
  displayName: string;
  studentType: StudentType;
}

export function saveProfile(state: AppState, uid: string, input: ProfileInput, nowIso: string): AppState {
  return {
    ...state,
    users: state.users.map((u) => (u.id === uid ? { ...u, displayName: input.displayName.trim(), studentType: input.studentType, updatedAt: nowIso } : u)),
  };
}
