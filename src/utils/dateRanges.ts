import dayjs from 'dayjs';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'quarter'
  | 'year'
  | 'financial_year'
  | 'previous_financial_year'
  | 'custom';

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export const DATE_RANGE_PRESETS: { label: string; value: DateRangePreset }[] = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'Last Month', value: 'last_month' },
  { label: 'Last 3 Months', value: 'last_3_months' },
  { label: 'Last 6 Months', value: 'last_6_months' },
  { label: 'This Quarter', value: 'quarter' },
  { label: 'This Year', value: 'year' },
  { label: 'Financial Year', value: 'financial_year' },
  { label: 'Previous Financial Year', value: 'previous_financial_year' },
  { label: 'Custom', value: 'custom' },
];

function startOfQuarter(date: dayjs.Dayjs): dayjs.Dayjs {
  const quarterStartMonth = Math.floor(date.month() / 3) * 3;
  return date.month(quarterStartMonth).startOf('month');
}

function startOfFinancialYear(date: dayjs.Dayjs, financialYearStartMonth: number): dayjs.Dayjs {
  const startMonthIndex = Math.min(Math.max(financialYearStartMonth, 1), 12) - 1;
  const year = date.month() < startMonthIndex ? date.year() - 1 : date.year();
  return date.year(year).month(startMonthIndex).startOf('month');
}

/** The last N full prior calendar months — not including the current, still-in-progress month.
 *  E.g. run in September, "Last 3 Months" means June 1 through August 31, not part of September. */
function lastNMonths(now: dayjs.Dayjs, n: number): DateRange {
  return {
    startDate: now.subtract(n, 'month').startOf('month').toDate(),
    endDate: now.subtract(1, 'month').endOf('month').toDate(),
  };
}

/** Every non-custom preset runs from the period's start through the end of today — not the
 * period's full/future end — since a report for "This Month" on the 8th shouldn't imply data
 * exists for the rest of the month. (Presets that are entirely in the past — Yesterday, Last
 * Month, Previous Financial Year — are the exception, since their own end date is already in
 * the past and doesn't need clamping to today.) */
export function resolveDateRange(preset: DateRangePreset, financialYearStartMonth: number, custom?: DateRange): DateRange {
  const now = dayjs();
  const endDate = now.endOf('day').toDate();

  switch (preset) {
    case 'today':
      return { startDate: now.startOf('day').toDate(), endDate };
    case 'yesterday': {
      const yesterday = now.subtract(1, 'day');
      return { startDate: yesterday.startOf('day').toDate(), endDate: yesterday.endOf('day').toDate() };
    }
    case 'week':
      return { startDate: now.startOf('week').toDate(), endDate };
    case 'month':
      return { startDate: now.startOf('month').toDate(), endDate };
    case 'last_month':
      return lastNMonths(now, 1);
    case 'last_3_months':
      return lastNMonths(now, 3);
    case 'last_6_months':
      return lastNMonths(now, 6);
    case 'quarter':
      return { startDate: startOfQuarter(now).toDate(), endDate };
    case 'year':
      return { startDate: now.startOf('year').toDate(), endDate };
    case 'financial_year':
      return { startDate: startOfFinancialYear(now, financialYearStartMonth).toDate(), endDate };
    case 'previous_financial_year': {
      const currentFyStart = startOfFinancialYear(now, financialYearStartMonth);
      return {
        startDate: currentFyStart.subtract(1, 'year').toDate(),
        endDate: currentFyStart.subtract(1, 'day').endOf('day').toDate(),
      };
    }
    case 'custom':
      return custom ?? { startDate: now.startOf('day').toDate(), endDate };
    default:
      return { startDate: now.startOf('day').toDate(), endDate };
  }
}
