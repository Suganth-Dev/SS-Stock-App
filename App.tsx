import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from './src/db/DatabaseProvider';
import { RootNavigator } from './src/navigation/RootNavigator';
import { PinGate } from './src/components/PinGate';
import { AutoBackupManager } from './src/components/AutoBackupManager';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AutoBackupManager />
        <PinGate>
          <DatabaseProvider>
            <RootNavigator />
          </DatabaseProvider>
        </PinGate>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
