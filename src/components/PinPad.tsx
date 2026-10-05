import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, radius, spacing, typography } from '../theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'backspace'];

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
}

export function PinPad({ value, onChange, length = 4 }: PinPadProps) {
  const handlePress = (key: string) => {
    if (key === 'backspace') {
      onChange(value.slice(0, -1));
    } else if (key && value.length < length) {
      onChange(value + key);
    }
  };

  return (
    <View>
      <View style={styles.dots}>
        {Array.from({ length }).map((_, i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
        ))}
      </View>
      <View style={styles.grid}>
        {KEYS.map((key, i) => (
          <Pressable
            key={i}
            style={({ pressed }) => [styles.key, pressed && key ? styles.keyPressed : null]}
            onPress={() => handlePress(key)}
            disabled={!key}
          >
            {key === 'backspace' ? (
              <Ionicons name="backspace-outline" size={22} color={colors.textPrimary} />
            ) : (
              <Text style={styles.keyLabel}>{key}</Text>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginBottom: spacing.xl },
  dot: { width: 16, height: 16, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.primary },
  dotFilled: { backgroundColor: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: 72 * 3 + spacing.sm * 6 },
  key: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    margin: spacing.sm,
  },
  keyPressed: { backgroundColor: colors.border },
  keyLabel: { ...typography.h1, color: colors.textPrimary },
});
