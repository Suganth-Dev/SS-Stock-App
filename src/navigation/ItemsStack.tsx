import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { ItemsScreen } from '../screens/items/ItemsScreen';
import { AddItemScreen } from '../screens/items/AddItemScreen';
import { EditItemScreen } from '../screens/items/EditItemScreen';
import { ItemDetailScreen } from '../screens/items/ItemDetailScreen';
import { ItemActivityScreen } from '../screens/items/ItemActivityScreen';
import { ScanBarcodeScreen } from '../screens/items/ScanBarcodeScreen';
import { colors } from '../theme';

export type ItemsStackParamList = {
  ItemsList: undefined;
  AddItem: { prefillBarcode?: string; onboarding?: boolean } | undefined;
  EditItem: { itemId: number };
  ItemDetail: { itemId: number; openTransfer?: boolean };
  ItemActivity: { itemId: number };
  ScanBarcode: undefined;
};

const Stack = createNativeStackNavigator<ItemsStackParamList>();

export function ItemsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Screen name="ItemsList" component={ItemsScreen} options={{ title: 'Items' }} />
      <Stack.Screen name="AddItem" component={AddItemScreen} options={{ title: 'Add Item' }} />
      <Stack.Screen name="EditItem" component={EditItemScreen} options={{ title: 'Edit Item' }} />
      <Stack.Screen name="ItemDetail" component={ItemDetailScreen} options={{ title: 'Item Details' }} />
      <Stack.Screen name="ItemActivity" component={ItemActivityScreen} options={{ title: 'Activity History' }} />
      <Stack.Screen name="ScanBarcode" component={ScanBarcodeScreen} options={{ title: 'Scan Barcode', headerTintColor: '#fff' }} />
    </Stack.Navigator>
  );
}
