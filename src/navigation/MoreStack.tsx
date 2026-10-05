import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { MoreMenuScreen } from '../screens/more/MoreMenuScreen';
import { GlobalSearchScreen } from '../screens/search/GlobalSearchScreen';
import { SeedDataScreen } from '../screens/settings/SeedDataScreen';
import { CompaniesScreen } from '../screens/companies/CompaniesScreen';
import { AddCompanyScreen } from '../screens/companies/AddCompanyScreen';
import { EditCompanyScreen } from '../screens/companies/EditCompanyScreen';
import { PartiesScreen } from '../screens/parties/PartiesScreen';
import { AddPartyScreen } from '../screens/parties/AddPartyScreen';
import { EditPartyScreen } from '../screens/parties/EditPartyScreen';
import { PartyDetailScreen } from '../screens/parties/PartyDetailScreen';
import { PurchasesScreen } from '../screens/purchases/PurchasesScreen';
import { AddPurchaseScreen } from '../screens/purchases/AddPurchaseScreen';
import { PurchaseDetailScreen } from '../screens/purchases/PurchaseDetailScreen';
import { PurchaseReturnsScreen } from '../screens/purchases/PurchaseReturnsScreen';
import { PurchaseBillPreviewScreen } from '../screens/purchases/PurchaseBillPreviewScreen';
import { ExpensesScreen } from '../screens/expenses/ExpensesScreen';
import { ChallansScreen } from '../screens/challans/ChallansScreen';
import { AddChallanScreen } from '../screens/challans/AddChallanScreen';
import { ChallanDetailScreen } from '../screens/challans/ChallanDetailScreen';
import { ChallanPreviewScreen } from '../screens/challans/ChallanPreviewScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { SalesReportScreen } from '../screens/reports/SalesReportScreen';
import { PurchaseReportScreen } from '../screens/reports/PurchaseReportScreen';
import { StockReportScreen } from '../screens/reports/StockReportScreen';
import { ProfitReportScreen } from '../screens/reports/ProfitReportScreen';
import { PartyReportScreen } from '../screens/reports/PartyReportScreen';
import { ExpenseReportScreen } from '../screens/reports/ExpenseReportScreen';
import { GstReportScreen } from '../screens/reports/GstReportScreen';
import { PaymentReportScreen } from '../screens/reports/PaymentReportScreen';
import { ReturnsReportScreen } from '../screens/reports/ReturnsReportScreen';
import { ChallanReportScreen } from '../screens/reports/ChallanReportScreen';
import { ConsolidatedReportScreen } from '../screens/reports/ConsolidatedReportScreen';
import { PaymentsScreen } from '../screens/payments/PaymentsScreen';
import { PaymentDetailScreen } from '../screens/payments/PaymentDetailScreen';
import { ActivityHistoryScreen } from '../screens/activity/ActivityHistoryScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { CategoriesScreen } from '../screens/settings/CategoriesScreen';
import { UnitsScreen } from '../screens/settings/UnitsScreen';
import { NotificationSettingsScreen } from '../screens/settings/NotificationSettingsScreen';
import { InvoiceSettingsScreen } from '../screens/settings/InvoiceSettingsScreen';
import { PaymentSettingsScreen } from '../screens/settings/PaymentSettingsScreen';
import { GstSettingsScreen } from '../screens/settings/GstSettingsScreen';
import { PickItemScreen } from '../screens/stock/PickItemScreen';
import { PrinterSettingsScreen } from '../screens/settings/PrinterSettingsScreen';
import { BackupScreen } from '../screens/settings/BackupScreen';
import { CloudBackupScreen } from '../screens/settings/CloudBackupScreen';
import { DataManagementScreen } from '../screens/settings/DataManagementScreen';
import { ExportDataScreen } from '../screens/settings/ExportDataScreen';
import { ImportDataScreen } from '../screens/settings/ImportDataScreen';
import { ImportPreviewScreen } from '../screens/settings/ImportPreviewScreen';
import { ImportResultScreen } from '../screens/settings/ImportResultScreen';
import type { ItemImportRow, PartyImportRow, ImportEntity, ImportCommitResult } from '../services/importService';
import { RestoreConfirmScreen } from '../screens/settings/RestoreConfirmScreen';
import { AppLockScreen } from '../screens/settings/AppLockScreen';
import { SetPinScreen } from '../screens/settings/SetPinScreen';
import { SecurityScreen } from '../screens/settings/SecurityScreen';
import { AboutScreen } from '../screens/settings/AboutScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { colors } from '../theme';
import type { BackupManifest } from '../services/backupService';

export type MoreStackParamList = {
  MoreMenu: undefined;
  GlobalSearch: undefined;
  SeedData: undefined;
  Companies: undefined;
  AddCompany: undefined;
  EditCompany: { companyId: number };
  Parties: { initialFilter?: 'customer' | 'supplier' | 'transporter' } | undefined;
  AddParty: { onboarding?: boolean } | undefined;
  EditParty: { partyId: number };
  PartyDetail: { partyId: number };
  Purchases: undefined;
  AddPurchase: undefined;
  PurchaseDetail: { purchaseId: number };
  PurchaseReturns: undefined;
  PurchaseBillPreview: { purchaseId: number };
  Expenses: undefined;
  Challans: undefined;
  AddChallan: undefined;
  ChallanDetail: { challanId: number };
  ChallanPreview: { challanId: number };
  Reports: undefined;
  SalesReport: undefined;
  PurchaseReport: undefined;
  StockReport: undefined;
  ProfitReport: undefined;
  PartyReport: undefined;
  ExpenseReport: undefined;
  GstReport: undefined;
  PaymentReport: undefined;
  ReturnsReport: undefined;
  ChallanReport: undefined;
  ConsolidatedReport: undefined;
  Payments: undefined;
  PaymentDetail: { paymentId: number };
  ActivityHistory: undefined;
  Settings: undefined;
  Categories: undefined;
  Units: undefined;
  PickItem: { mode: 'adjustment' | 'transfer' };
  NotificationSettings: undefined;
  InvoiceSettings: undefined;
  GstSettings: undefined;
  PaymentSettings: undefined;
  PrinterSettings: undefined;
  DataManagement: undefined;
  ExportData: undefined;
  ImportData: undefined;
  ImportPreview: { entity: ImportEntity; rows: ItemImportRow[] | PartyImportRow[] };
  ImportResult: { result: ImportCommitResult };
  Backup: undefined;
  CloudBackup: undefined;
  RestoreConfirm: { zipUri: string; manifest: BackupManifest; origin?: 'onboarding' | 'settings' };
  AppLock: undefined;
  SetPin: undefined;
  Security: undefined;
  About: undefined;
  Notifications: undefined;
};

const Stack = createNativeStackNavigator<MoreStackParamList>();

export function MoreStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Screen name="MoreMenu" component={MoreMenuScreen} options={{ title: 'More' }} />
      <Stack.Screen name="GlobalSearch" component={GlobalSearchScreen} options={{ title: 'Search' }} />
      <Stack.Screen name="SeedData" component={SeedDataScreen} options={{ title: 'Seed Demo Data' }} />
      <Stack.Screen name="Companies" component={CompaniesScreen} options={{ title: 'Businesses' }} />
      <Stack.Screen name="AddCompany" component={AddCompanyScreen} options={{ title: 'Add Business' }} />
      <Stack.Screen name="EditCompany" component={EditCompanyScreen} options={{ title: 'Edit Business' }} />
      <Stack.Screen name="Parties" component={PartiesScreen} options={{ title: 'Parties' }} />
      <Stack.Screen name="AddParty" component={AddPartyScreen} options={{ title: 'Add Party' }} />
      <Stack.Screen name="EditParty" component={EditPartyScreen} options={{ title: 'Edit Party' }} />
      <Stack.Screen name="PartyDetail" component={PartyDetailScreen} options={{ title: 'Party' }} />
      <Stack.Screen name="Purchases" component={PurchasesScreen} options={{ title: 'Purchases' }} />
      <Stack.Screen name="AddPurchase" component={AddPurchaseScreen} options={{ title: 'Add Purchase' }} />
      <Stack.Screen name="PurchaseDetail" component={PurchaseDetailScreen} options={{ title: 'Purchase' }} />
      <Stack.Screen name="PurchaseReturns" component={PurchaseReturnsScreen} options={{ title: 'Purchase Returns' }} />
      <Stack.Screen name="PurchaseBillPreview" component={PurchaseBillPreviewScreen} options={{ title: 'Purchase Bill' }} />
      <Stack.Screen name="Expenses" component={ExpensesScreen} options={{ title: 'Expenses' }} />
      <Stack.Screen name="Challans" component={ChallansScreen} options={{ title: 'Delivery Challans' }} />
      <Stack.Screen name="AddChallan" component={AddChallanScreen} options={{ title: 'Add Delivery Challan' }} />
      <Stack.Screen name="ChallanDetail" component={ChallanDetailScreen} options={{ title: 'Delivery Challan' }} />
      <Stack.Screen name="ChallanPreview" component={ChallanPreviewScreen} options={{ title: 'Challan Preview' }} />
      <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Reports' }} />
      <Stack.Screen name="SalesReport" component={SalesReportScreen} options={{ title: 'Sales Report' }} />
      <Stack.Screen name="PurchaseReport" component={PurchaseReportScreen} options={{ title: 'Purchase Report' }} />
      <Stack.Screen name="StockReport" component={StockReportScreen} options={{ title: 'Stock Report' }} />
      <Stack.Screen name="ProfitReport" component={ProfitReportScreen} options={{ title: 'Profit Report' }} />
      <Stack.Screen name="PartyReport" component={PartyReportScreen} options={{ title: 'Party Report' }} />
      <Stack.Screen name="ExpenseReport" component={ExpenseReportScreen} options={{ title: 'Expense Report' }} />
      <Stack.Screen name="GstReport" component={GstReportScreen} options={{ title: 'GST Report' }} />
      <Stack.Screen name="PaymentReport" component={PaymentReportScreen} options={{ title: 'Payment Report' }} />
      <Stack.Screen name="ReturnsReport" component={ReturnsReportScreen} options={{ title: 'Returns Report' }} />
      <Stack.Screen name="ChallanReport" component={ChallanReportScreen} options={{ title: 'Delivery Challan Report' }} />
      <Stack.Screen name="ConsolidatedReport" component={ConsolidatedReportScreen} options={{ title: 'Complete Business Report' }} />
      <Stack.Screen name="Payments" component={PaymentsScreen} options={{ title: 'Payments' }} />
      <Stack.Screen name="PaymentDetail" component={PaymentDetailScreen} options={{ title: 'Payment' }} />
      <Stack.Screen name="ActivityHistory" component={ActivityHistoryScreen} options={{ title: 'Activity History' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: 'Categories' }} />
      <Stack.Screen name="Units" component={UnitsScreen} options={{ title: 'Units' }} />
      <Stack.Screen
        name="PickItem"
        component={PickItemScreen}
        options={({ route }) => ({ title: route.params.mode === 'transfer' ? 'Transfer Stock' : 'Stock Adjustment' })}
      />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ title: 'Notification Settings' }} />
      <Stack.Screen name="InvoiceSettings" component={InvoiceSettingsScreen} options={{ title: 'Invoice Settings' }} />
      <Stack.Screen name="GstSettings" component={GstSettingsScreen} options={{ title: 'GST Settings' }} />
      <Stack.Screen name="PaymentSettings" component={PaymentSettingsScreen} options={{ title: 'Payment Settings' }} />
      <Stack.Screen name="PrinterSettings" component={PrinterSettingsScreen} options={{ title: 'Bluetooth Printer' }} />
      <Stack.Screen name="DataManagement" component={DataManagementScreen} options={{ title: 'Data Management' }} />
      <Stack.Screen name="ExportData" component={ExportDataScreen} options={{ title: 'Export Data' }} />
      <Stack.Screen name="ImportData" component={ImportDataScreen} options={{ title: 'Import Data' }} />
      <Stack.Screen name="ImportPreview" component={ImportPreviewScreen} options={{ title: 'Review Import' }} />
      <Stack.Screen name="ImportResult" component={ImportResultScreen} options={{ title: 'Import Result', headerBackVisible: false }} />
      <Stack.Screen name="Backup" component={BackupScreen} options={{ title: 'Backup & Restore' }} />
      <Stack.Screen name="CloudBackup" component={CloudBackupScreen} options={{ title: 'Cloud Backup' }} />
      <Stack.Screen name="RestoreConfirm" component={RestoreConfirmScreen} options={{ title: 'Restore Backup' }} />
      <Stack.Screen name="AppLock" component={AppLockScreen} options={{ title: 'App Lock' }} />
      <Stack.Screen name="SetPin" component={SetPinScreen} options={{ title: 'Set PIN' }} />
      <Stack.Screen name="Security" component={SecurityScreen} options={{ title: 'Security' }} />
      <Stack.Screen name="About" component={AboutScreen} options={{ title: 'About' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
    </Stack.Navigator>
  );
}
