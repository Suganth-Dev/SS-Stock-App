import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { companyService } from '../services/companyService';
import { loadPersistedActiveCompanyId, useCompanyStore } from '../store/companyStore';
import { addDatabaseChangeListener } from '../db/client';
import { colors } from '../theme';
import { MainTabs } from './MainTabs';
import { AddCompanyScreen } from '../screens/companies/AddCompanyScreen';
import { WelcomeScreen } from '../screens/onboarding/WelcomeScreen';
import { SetupChecklistScreen } from '../screens/onboarding/SetupChecklistScreen';
import { CategoriesScreen } from '../screens/settings/CategoriesScreen';
import { AddItemScreen } from '../screens/items/AddItemScreen';
import { AddPartyScreen } from '../screens/parties/AddPartyScreen';
import { RestoreConfirmScreen } from '../screens/settings/RestoreConfirmScreen';
import { ActivationScreen } from '../screens/auth/ActivationScreen';
import { DeviceVerificationScreen } from '../screens/auth/DeviceVerificationScreen';
import { licenseService } from '../services/licenseService';

const OnboardingStack = createNativeStackNavigator();

export function RootNavigator() {
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId);
  const setActiveCompanyId = useCompanyStore((s) => s.setActiveCompanyId);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [isDeviceVerified, setIsDeviceVerified] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);

  const bootstrap = React.useCallback(async () => {
    try {
      // 1. Verify device licensing before allowing access into the app
      const deviceRes = await licenseService.checkOrRegisterDevice();
      setIsDeviceVerified(deviceRes.status === 'ACTIVE');

      const [companies, persistedId] = await Promise.all([
        companyService.listCompanies(),
        loadPersistedActiveCompanyId(),
      ]);
      if (companies.length > 0) {
        const stillValid = persistedId != null && companies.some((c) => c.id === persistedId);
        setActiveCompanyId(stillValid ? persistedId : companies[0].id);
        setNeedsOnboarding(false);
        setOnboardingDone(true);
      } else {
        setNeedsOnboarding(true);
        setOnboardingDone(false);
      }
    } catch (e) {
      console.warn('[RootNavigator] Bootstrap error:', e);
      setNeedsOnboarding(true);
    } finally {
      setBootstrapping(false);
    }
  }, [setActiveCompanyId]);

  useEffect(() => {
    bootstrap();

    const unsubscribe = addDatabaseChangeListener(() => {
      // Re-bootstrap company and onboarding state when database is replaced / restored
      bootstrap();
    });

    return unsubscribe;
  }, [bootstrap]);

  if (bootstrapping) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Device Security Gate: if this hardware device is not yet verified, show verification screen
  if (!isDeviceVerified) {
    return (
      <DeviceVerificationScreen
        onVerified={() => {
          setIsDeviceVerified(true);
        }}
      />
    );
  }

  const showOnboarding = activeCompanyId == null || (needsOnboarding && !onboardingDone);

  return (
    <NavigationContainer>
      {!showOnboarding ? (
        <MainTabs />
      ) : (
        <OnboardingStack.Navigator
          screenOptions={{
            headerShown: false,
            headerStyle: { backgroundColor: colors.primary },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '600' },
          }}
        >
          <OnboardingStack.Screen name="Welcome" component={WelcomeScreen} />
          <OnboardingStack.Screen name="Activation">
            {({ route, navigation }: any) => (
              <ActivationScreen
                userEmail={route.params?.userEmail || ''}
                userId={route.params?.userId || ''}
                authToken={route.params?.authToken}
                onActivated={() => navigation.navigate('Welcome')}
                onSignOut={() => navigation.navigate('Welcome')}
              />
            )}
          </OnboardingStack.Screen>
          <OnboardingStack.Screen
            name="RestoreConfirm"
            component={RestoreConfirmScreen}
            options={{ headerShown: true, title: 'Restore Backup' }}
          />
          <OnboardingStack.Screen name="AddCompany" component={AddCompanyScreen} />
          <OnboardingStack.Screen
            name="Categories"
            component={CategoriesScreen}
            options={{ headerShown: true, title: 'Categories' }}
          />
          <OnboardingStack.Screen
            name="AddItem"
            component={AddItemScreen}
            options={{ headerShown: true, title: 'Add Item' }}
          />
          <OnboardingStack.Screen
            name="AddParty"
            component={AddPartyScreen}
            options={{ headerShown: true, title: 'Add Party' }}
          />
          <OnboardingStack.Screen name="SetupChecklist">
            {() => <SetupChecklistScreen onDone={() => setOnboardingDone(true)} />}
          </OnboardingStack.Screen>
        </OnboardingStack.Navigator>
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
