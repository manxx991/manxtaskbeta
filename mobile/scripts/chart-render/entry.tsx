import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReportScreen from '../../src/app/report';
import { FinancialTrendChart } from '../../src/components/FinancialTrendChart';
import { CategoryBreakdownChart } from '../../src/components/CategoryBreakdownChart';
import type {
  ExpenseCategoryBreakdownItem,
  WeeklyTrendBucket,
} from '@manxtask/core/finance';

(globalThis as { __DEV__?: boolean }).__DEV__ = true;

type ThemeMode = 'light' | 'dark';

function setGlobals(period: string, theme: ThemeMode): void {
  const g = globalThis as {
    __REPORT_TEST_PERIOD__?: string;
    __REPORT_TEST_THEME__?: string;
  };
  g.__REPORT_TEST_PERIOD__ = period;
  g.__REPORT_TEST_THEME__ = theme;
}

export function renderReport(period: string, theme: ThemeMode = 'light'): string {
  setGlobals(period, theme);
  return renderToStaticMarkup(<ReportScreen />);
}

export function renderTrend(
  buckets: WeeklyTrendBucket[],
  period = '2026-11',
  theme: ThemeMode = 'light',
): string {
  setGlobals(period, theme);
  return renderToStaticMarkup(<FinancialTrendChart period={period} buckets={buckets} />);
}

export function renderDonut(
  items: ExpenseCategoryBreakdownItem[],
  totalExpense: number,
  period = '2026-11',
  theme: ThemeMode = 'light',
): string {
  setGlobals(period, theme);
  return renderToStaticMarkup(
    <CategoryBreakdownChart period={period} items={items} totalExpense={totalExpense} />,
  );
}
