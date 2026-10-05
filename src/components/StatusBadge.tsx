import React from 'react';
import { StyleSheet, Text, type TextStyle } from 'react-native';

import { colors, radius, spacing, typography } from '../theme';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_COLORS: Record<StatusTone, { color: string; background: string }> = {
  success: { color: colors.success, background: colors.successLight },
  warning: { color: colors.warning, background: colors.warningLight },
  danger: { color: colors.danger, background: colors.dangerLight },
  info: { color: colors.info, background: colors.infoLight },
  neutral: { color: colors.textSecondary, background: colors.backgroundSecondary },
};

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  style?: TextStyle;
}

export function StatusBadge({ label, tone, style }: StatusBadgeProps) {
  const { color, background } = TONE_COLORS[tone];
  return <Text style={[styles.badge, { color, backgroundColor: background }, style]}>{label}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    ...typography.caption,
    fontWeight: '700',
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
    overflow: 'hidden',
  },
});
