import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from './Screen';
import { colors, spacing, typography } from '../theme';

interface PlaceholderScreenProps {
  title: string;
  description: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function PlaceholderScreen({ title, description, icon = 'construct-outline' }: PlaceholderScreenProps) {
  return (
    <Screen>
      <View style={styles.container}>
        <Ionicons name={icon} size={40} color={colors.textMuted} />
        <Text style={typography.h3}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl * 2,
    gap: spacing.md,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
});
