type RouterGlobal = typeof globalThis & {
  __REPORT_TEST_PERIOD__?: string;
};

export const useRouter = () => ({
  push: () => {},
  replace: () => {},
  back: () => {},
  navigate: () => {},
});

export const useLocalSearchParams = () => ({
  period: (globalThis as RouterGlobal).__REPORT_TEST_PERIOD__,
});
