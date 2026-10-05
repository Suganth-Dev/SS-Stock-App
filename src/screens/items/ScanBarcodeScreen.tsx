import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Button } from '../../components/Button';
import { itemService } from '../../services/itemService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { ItemsStackParamList } from '../../navigation/ItemsStack';

export function ScanBarcodeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ItemsStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);

  const handleScanned = async (result: { data: string }) => {
    if (!scanning) return;
    setScanning(false);
    const item = await itemService.findByBarcode(companyId, result.data);
    if (item) {
      navigation.replace('ItemDetail', { itemId: item.id });
    } else {
      setNotFoundCode(result.data);
    }
  };

  const handleRescan = () => {
    setNotFoundCode(null);
    setScanning(true);
  };

  if (!permission) {
    return <View style={styles.center} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>Camera access is needed to scan a barcode.</Text>
        <Button label="Grant Camera Access" onPress={requestPermission} style={styles.spacer} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] }}
        onBarcodeScanned={scanning ? handleScanned : undefined}
      />
      <View style={styles.frame} />

      {notFoundCode ? (
        <View style={styles.resultCard}>
          <Text style={typography.h3}>No item found</Text>
          <Text style={styles.message}>No item matches barcode "{notFoundCode}".</Text>
          <Button label="Scan Again" variant="ghost" onPress={handleRescan} style={styles.spacer} />
          <Button
            label="Add as New Item"
            onPress={() => navigation.replace('AddItem', { prefillBarcode: notFoundCode })}
            style={styles.spacer}
          />
        </View>
      ) : (
        <View style={styles.hintCard}>
          <Text style={styles.hintText}>Point the camera at a barcode</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  spacer: { marginTop: spacing.md },
  frame: {
    position: 'absolute',
    top: '35%',
    left: '15%',
    right: '15%',
    height: '20%',
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: radius.md,
  },
  hintCard: { position: 'absolute', bottom: spacing.xxl, alignSelf: 'center' },
  hintText: { ...typography.body, color: '#fff' },
  resultCard: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
});
