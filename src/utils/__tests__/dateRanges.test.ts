import dayjs from 'dayjs';

import { resolveDateRange } from '../dateRanges';

describe('resolveDateRange', () => {
  it('today starts at the beginning of today and ends at the end of today', () => {
    const range = resolveDateRange('today', 4);
    expect(dayjs(range.startDate).isSame(dayjs(), 'day')).toBe(true);
    expect(range.startDate.getHours()).toBe(0);
    expect(range.endDate.getHours()).toBe(23);
  });

  it('month starts on the 1st of the current month', () => {
    const range = resolveDateRange('month', 4);
    expect(range.startDate.getDate()).toBe(1);
    expect(range.startDate.getMonth()).toBe(dayjs().month());
  });

  it('custom uses the provided range as-is', () => {
    const custom = { startDate: new Date(2026, 0, 1), endDate: new Date(2026, 0, 31) };
    const range = resolveDateRange('custom', 4, custom);
    expect(range).toEqual(custom);
  });

  it('custom falls back to today when no custom range is provided', () => {
    const range = resolveDateRange('custom', 4);
    expect(dayjs(range.startDate).isSame(dayjs(), 'day')).toBe(true);
  });

  it('week starts on the configured start of the current week', () => {
    const range = resolveDateRange('week', 4);
    expect(dayjs(range.startDate).isSame(dayjs().startOf('week'), 'day')).toBe(true);
  });

  it('quarter starts on the first day of the current 3-month quarter block', () => {
    const now = dayjs().month(7).date(20); // August 20th → Q3 block (Jul-Sep, 0-indexed 6-8)
    jest.useFakeTimers().setSystemTime(now.toDate());
    const range = resolveDateRange('quarter', 4);
    expect(range.startDate.getMonth()).toBe(6); // July
    expect(range.startDate.getDate()).toBe(1);
    jest.useRealTimers();
  });

  it('year starts on January 1st of the current calendar year', () => {
    const range = resolveDateRange('year', 4);
    expect(range.startDate.getMonth()).toBe(0);
    expect(range.startDate.getDate()).toBe(1);
    expect(range.startDate.getFullYear()).toBe(dayjs().year());
  });
});

describe('yesterday preset', () => {
  it('covers exactly the previous calendar day, not clamped to today', () => {
    const now = dayjs().month(5).date(15); // June 15th
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('yesterday', 4);
    expect(dayjs(range.startDate).date()).toBe(14);
    expect(dayjs(range.endDate).date()).toBe(14);
    expect(range.startDate.getHours()).toBe(0);
    expect(range.endDate.getHours()).toBe(23);

    jest.useRealTimers();
  });

  it('rolls back across a month boundary correctly', () => {
    const now = dayjs().month(2).date(1); // March 1st
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('yesterday', 4);
    expect(dayjs(range.startDate).month()).toBe(1); // February
    expect(dayjs(range.startDate).date()).toBe(28); // or 29 in a leap year, but never March

    jest.useRealTimers();
  });
});

describe('last N months presets (full prior calendar months only)', () => {
  it('last_month excludes the current, still-in-progress month', () => {
    const now = dayjs().month(8).date(10); // September 10th
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('last_month', 4);
    expect(dayjs(range.startDate).month()).toBe(7); // August
    expect(dayjs(range.startDate).date()).toBe(1);
    expect(dayjs(range.endDate).month()).toBe(7); // still August, not September
    expect(dayjs(range.endDate).date()).toBe(31);

    jest.useRealTimers();
  });

  it('last_3_months spans exactly 3 full prior calendar months', () => {
    const now = dayjs().month(8).date(10); // September 10th
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('last_3_months', 4);
    expect(dayjs(range.startDate).month()).toBe(5); // June
    expect(dayjs(range.startDate).date()).toBe(1);
    expect(dayjs(range.endDate).month()).toBe(7); // August
    expect(dayjs(range.endDate).date()).toBe(31);

    jest.useRealTimers();
  });

  it('last_6_months straddles a calendar-year boundary correctly', () => {
    const now = dayjs().month(1).date(10); // February 10th
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('last_6_months', 4);
    // 6 full months back from February start = previous August
    expect(dayjs(range.startDate).month()).toBe(7); // August
    expect(dayjs(range.startDate).year()).toBe(now.year() - 1);
    expect(dayjs(range.endDate).month()).toBe(0); // January
    expect(dayjs(range.endDate).year()).toBe(now.year());
    expect(dayjs(range.endDate).date()).toBe(31);

    jest.useRealTimers();
  });
});

describe('previous_financial_year preset', () => {
  it('covers exactly the FY immediately before the current one', () => {
    const now = dayjs().month(8).date(15); // September 15th, FY starts April
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('previous_financial_year', 4);
    expect(dayjs(range.startDate).month()).toBe(3); // April
    expect(dayjs(range.startDate).year()).toBe(now.year() - 1);
    expect(dayjs(range.endDate).month()).toBe(2); // March
    expect(dayjs(range.endDate).date()).toBe(31);
    expect(dayjs(range.endDate).year()).toBe(now.year());

    jest.useRealTimers();
  });

  it('never overlaps with the current financial_year range', () => {
    const now = dayjs().month(1).date(10); // February, before this year's FY start
    jest.useFakeTimers().setSystemTime(now.toDate());

    const current = resolveDateRange('financial_year', 4);
    const previous = resolveDateRange('previous_financial_year', 4);
    expect(dayjs(previous.endDate).isBefore(dayjs(current.startDate))).toBe(true);

    jest.useRealTimers();
  });
});

describe('financial_year preset (Indian FY convention)', () => {
  it('starts the FY on the configured start month of the same calendar year, once that month has passed', () => {
    const now = dayjs().month(8).date(15); // September 15th
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('financial_year', 4); // FY starts in April
    expect(range.startDate.getMonth()).toBe(3); // April, 0-indexed
    expect(range.startDate.getFullYear()).toBe(now.year());
    expect(range.startDate.getDate()).toBe(1);

    jest.useRealTimers();
  });

  it('rolls back to the previous calendar year before the FY start month arrives', () => {
    const now = dayjs().month(1).date(10); // February 10th, before April
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('financial_year', 4);
    expect(range.startDate.getMonth()).toBe(3);
    expect(range.startDate.getFullYear()).toBe(now.year() - 1);

    jest.useRealTimers();
  });

  it('treats the FY start month itself as already inside the new financial year', () => {
    const now = dayjs().month(3).date(1); // April 1st exactly
    jest.useFakeTimers().setSystemTime(now.toDate());

    const range = resolveDateRange('financial_year', 4);
    expect(range.startDate.getFullYear()).toBe(now.year());

    jest.useRealTimers();
  });
});
