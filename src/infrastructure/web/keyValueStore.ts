import type { KeyValueStore } from '../../application/ports';

/** Adapter web KeyValueStore berbasis localStorage. */
export const webKeyValueStore: KeyValueStore = {
  async getItem(key) {
    return localStorage.getItem(key);
  },
  async setItem(key, value) {
    localStorage.setItem(key, value);
  },
  async removeItem(key) {
    localStorage.removeItem(key);
  },
};
