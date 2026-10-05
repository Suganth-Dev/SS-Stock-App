import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { SalesScreen } from '../screens/sales/SalesScreen';
import { AddSaleScreen } from '../screens/sales/AddSaleScreen';
import { SaleDetailScreen } from '../screens/sales/SaleDetailScreen';
import { ScanSaleItemScreen } from '../screens/sales/ScanSaleItemScreen';
import { InvoicePreviewScreen } from '../screens/sales/InvoicePreviewScreen';
import { SalesReturnsScreen } from '../screens/sales/SalesReturnsScreen';
import { colors } from '../theme';

export type SalesStackParamList = {
  SalesList: undefined;
  AddSale: { scannedItemId?: number } | undefined;
  SaleDetail: { saleId: number };
  ScanSaleItem: undefined;
  InvoicePreview: { saleId: number };
  SalesReturns: undefined;
};

const Stack = createNativeStackNavigator<SalesStackParamList>();

export function SalesStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Screen name="SalesList" component={SalesScreen} options={{ title: 'Sales' }} />
      <Stack.Screen name="AddSale" component={AddSaleScreen} options={{ title: 'New Sale' }} />
      <Stack.Screen name="SaleDetail" component={SaleDetailScreen} options={{ title: 'Sale' }} />
      <Stack.Screen name="ScanSaleItem" component={ScanSaleItemScreen} options={{ title: 'Scan Item', headerTintColor: '#fff' }} />
      <Stack.Screen name="InvoicePreview" component={InvoicePreviewScreen} options={{ title: 'Sale Bill' }} />
      <Stack.Screen name="SalesReturns" component={SalesReturnsScreen} options={{ title: 'Sales Returns' }} />
    </Stack.Navigator>
  );
}
