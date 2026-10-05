import type { TextStyle } from 'react-native';

export const typography: Record<'h1' | 'h2' | 'h3' | 'cardValue' | 'body' | 'caption' | 'label', TextStyle> = {
  h1: { fontSize: 26, fontWeight: '700' },
  h2: { fontSize: 20, fontWeight: '600' },
  h3: { fontSize: 18, fontWeight: '600' },
  cardValue: { fontSize: 22, fontWeight: '700' },
  body: { fontSize: 14, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '400' },
  label: { fontSize: 13, fontWeight: '600' },
};
