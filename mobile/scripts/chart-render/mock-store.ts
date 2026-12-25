import { buildChartFixture, chartFixturePeriod } from '../../src/features/finance/financeFixtures';
import { emptyState } from '../../../src/core/types';

export const TEST_UID = 'dev-user-1';
export const TEST_NOW = new Date(2026, 11, 24, 10, 0, 0);
export const TEST_PERIOD = chartFixturePeriod(TEST_NOW);

const plan = buildChartFixture(
  { ...emptyState, currentUserId: TEST_UID },
  TEST_UID,
  TEST_NOW,
);
if (!plan.ok) throw new Error(plan.reason);
export const TEST_STATE = plan.state;

export const useNativeStore = () => ({ state: TEST_STATE, uid: TEST_UID });
export const useNow = () => TEST_NOW;
