import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { colors, radius, typography } from '../theme';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { SalesStack } from './SalesStack';
import { StockStack } from './StockStack';
import { ItemsStack } from './ItemsStack';
import { MoreStack } from './MoreStack';
import { notificationService } from '../services/notificationService';
import { useCompanyStore } from '../store/companyStore';
import { useNotificationStore } from '../store/notificationStore';

export type MainTabsParamList = {
  Home: undefined;
  Sales: undefined;
  Stock: undefined;
  Items: undefined;
  More: undefined;
};

const icons: Record<keyof MainTabsParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home-outline',
  Sales: 'receipt-outline',
  Stock: 'cube-outline',
  Items: 'pricetags-outline',
  More: 'menu-outline',
};

const Tab = createBottomTabNavigator<MainTabsParamList>();

export function MainTabs() {
  const companyId = useCompanyStore((s) => s.activeCompanyId);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (companyId != null) {
      notificationService.countUnread(companyId).then(setUnreadCount);
    }
  }, [companyId, setUnreadCount]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: [styles.tabBar, { height: 58 + insets.bottom + 18, paddingBottom: insets.bottom + 18 }],
        tabBarItemStyle: styles.tabBarItem,
        tabBarLabelStyle: { ...typography.caption, fontWeight: '700', marginTop: 2 },
        tabBarIcon: ({ color, size, focused }) => (
          <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
            <Ionicons name={icons[route.name]} color={color} size={size} />
          </View>
        ),
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Sales" component={SalesStack} />
      <Tab.Screen name="Stock" component={StockStack} />
      <Tab.Screen name="Items" component={ItemsStack} />
      <Tab.Screen name="More" component={MoreStack} options={{ tabBarBadge: unreadCount > 0 ? unreadCount : undefined }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: 10,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 12,
  },
  tabBarItem: { paddingTop: 2 },
  iconWrap: {
    width: 44,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: colors.primaryLight },
});
