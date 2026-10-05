import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DatePickerField } from './DatePickerField';
import { DATE_RANGE_PRESETS, resolveDateRange, type DateRange, type DateRangePreset } from '../utils/dateRanges';
import { colors, radius, spacing, typography } from '../theme';

interface DateRangePickerProps {
  preset: DateRangePreset;
  range: DateRange;
  financialYearStartMonth: number;
  onChange: (preset: DateRangePreset, range: DateRange) => void;
}

export function DateRangePicker({ preset, range, financialYearStartMonth, onChange }: DateRangePickerProps) {
  const handlePresetPress = (next: DateRangePreset) => {
    if (next === 'custom') {
      onChange('custom', range);
      return;
    }
    onChange(next, resolveDateRange(next, financialYearStartMonth));
  };

  return (
    <View>
      <View style={styles.chipRow}>
        {DATE_RANGE_PRESETS.map((item) => (
          <Pressable
            key={item.value}
            style={[styles.chip, preset === item.value && styles.chipActive]}
            onPress={() => handlePresetPress(item.value)}
          >
            <Text style={[styles.chipText, preset === item.value && styles.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      {preset === 'custom' ? (
        <View style={styles.customRow}>
          <DatePickerField
            label="Start Date"
            value={range.startDate}
            maximumDate={range.endDate}
            onChange={(date) => onChange('custom', { ...range, startDate: date })}
          />
          <DatePickerField
            label="End Date"
            value={range.endDate}
            minimumDate={range.startDate}
            maximumDate={new Date()}
            onChange={(date) => onChange('custom', { ...range, endDate: date })}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.body, color: colors.textPrimary },
  chipTextActive: { color: '#fff' },
  customRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
});
