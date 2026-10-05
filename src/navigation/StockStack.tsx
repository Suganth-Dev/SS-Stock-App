import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { StockListScreen } from '../screens/stock/StockListScreen';
import { StockHistoryScreen } from '../screens/stock/StockHistoryScreen';
import { StockInScreen } from '../screens/stock/StockInScreen';
import { StockOutScreen } from '../screens/stock/StockOutScreen';
import { colors } from '../theme';

export type StockStackParamList = {
  StockList: undefined;
  StockHistory: { itemId: number };
  StockIn: { itemId: number };
  StockOut: { itemId: number };
};

const Stack = createNativeStackNavigator<StockStackParamList>();

export function StockStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Screen name="StockList" component={StockListScreen} options={{ title: 'Stock' }} />
      <Stack.Screen name="StockHistory" component={StockHistoryScreen} options={{ title: 'Stock History' }} />
      <Stack.Screen name="StockIn" component={StockInScreen} options={{ title: 'Stock In' }} />
      <Stack.Screen name="StockOut" component={StockOutScreen} options={{ title: 'Stock Out' }} />
    </Stack.Navigator>
  );
}
