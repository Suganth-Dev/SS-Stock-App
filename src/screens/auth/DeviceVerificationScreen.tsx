import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  Clipboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../theme';
import {
  formatActivationCodeInput,
  getDeviceModelName,
  getOrCreateDeviceId,
  licenseService,
} from '../../services/licenseService';
import { getAdminWhatsAppNumber } from '../../config/firebaseConfig';

interface DeviceVerificationScreenProps {
  onVerified: () => void;
}

export function DeviceVerificationScreen({ onVerified }: DeviceVerificationScreenProps) {
  const [deviceId, setDeviceId] = useState<string>('Loading...');
  const [deviceModel, setDeviceModel] = useState<string>('Android Device');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Initialize and register device in Firebase
  const initDevice = async () => {
    try {
      const id = await getOrCreateDeviceId();
      const model = getDeviceModelName();
      setDeviceId(id);
      setDeviceModel(model);

      const res = await licenseService.checkOrRegisterDevice();
      if (res.status === 'ACTIVE') {
        onVerified();
      }
    } catch (e) {
      console.warn('[DeviceVerificationScreen] Init error:', e);
    }
  };

  useEffect(() => {
    initDevice();
  }, []);

  // Copy Device ID
  const handleCopyId = () => {
    Clipboard.setString(deviceId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // WhatsApp request
  const handleRequestWhatsApp = async () => {
    const adminPhone = getAdminWhatsAppNumber();
    const msg = `Hello! I installed SS-Stock.\n\n📱 Model: ${deviceModel}\n🔒 Device ID: ${deviceId}\n\nPlease generate and provide my activation code. Thank you!`;
    const url = `whatsapp://send?phone=${adminPhone}&text=${encodeURIComponent(msg)}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(`https://wa.me/${adminPhone}?text=${encodeURIComponent(msg)}`);
      }
    } catch {
      Alert.alert('Device ID Copied', `Your Device ID is:\n${deviceId}\nPlease share it with your administrator.`);
    }
  };

  // Manual refresh in case admin approved device remotely
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await licenseService.checkOrRegisterDevice();
      if (res.status === 'ACTIVE') {
        Alert.alert('Device Activated', 'Your device has been approved by the administrator!', [
          { text: 'Continue', onPress: onVerified },
        ]);
      } else {
        Alert.alert('Status: Pending', 'This device has not yet been approved. Please enter your activation code.');
      }
    } catch (e: any) {
      Alert.alert('Check Failed', e.message || 'Could not reach server.');
    } finally {
      setRefreshing(false);
    }
  };

  // Redeem code
  const handleActivate = async () => {
    const cleaned = code.trim();
    if (cleaned.length < 10) {
      Alert.alert('Invalid Code', 'Please enter a valid 12-character activation code.');
      return;
    }

    setLoading(true);
    try {
      const result = await licenseService.redeemDeviceCode(cleaned);
      if (result.success) {
        Alert.alert('Device Activated!', 'Your phone is successfully verified and unlocked.', [
          { text: 'Start SS-Stock', onPress: onVerified },
        ]);
      } else {
        Alert.alert('Verification Failed', result.message || 'Invalid code for this device.');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to verify activation code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Shield Icon Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark" size={44} color="#6366f1" />
          </View>
          <Text style={styles.title}>SS-Stock Device Security</Text>
          <Text style={styles.subtitle}>
            Device Authorization Required
          </Text>
        </View>

        {/* Device Information Card */}
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>PHONE MODEL</Text>
            <Text style={styles.modelText}>{deviceModel}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>YOUR HARDWARE DEVICE ID</Text>
            <View style={styles.idBox}>
              <Text style={styles.idText} selectable numberOfLines={1}>
                {deviceId}
              </Text>
              <TouchableOpacity style={styles.copyBtn} onPress={handleCopyId}>
                <Ionicons
                  name={copied ? 'checkmark-circle' : 'copy-outline'}
                  size={18}
                  color={copied ? '#10b981' : colors.primary}
                />
                <Text style={[styles.copyText, copied && { color: '#10b981' }]}>
                  {copied ? 'Copied' : 'Copy'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.statusRow}>
            <Text style={styles.label}>STATUS</Text>
            <View style={styles.badgeWarning}>
              <View style={styles.dotWarning} />
              <Text style={styles.badgeTextWarning}>Pending Activation</Text>
            </View>
          </View>
        </View>

        {/* Request via WhatsApp Button */}
        <TouchableOpacity style={styles.whatsappBtn} onPress={handleRequestWhatsApp}>
          <Ionicons name="logo-whatsapp" size={20} color="#fff" />
          <Text style={styles.whatsappBtnText}>Send Device ID to Admin on WhatsApp</Text>
        </TouchableOpacity>

        {/* Activation Code Form */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Enter Activation Code</Text>
          <Text style={styles.formHelp}>
            Enter the 12-character code sent by your administrator:
          </Text>

          <TextInput
            style={styles.input}
            placeholder="SS__-____-____"
            placeholderTextColor="#9ca3af"
            value={code}
            onChangeText={(t) => setCode(formatActivationCodeInput(t))}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={14}
          />

          <TouchableOpacity
            style={[styles.activateBtn, loading && styles.btnDisabled]}
            onPress={handleActivate}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="key" size={18} color="#fff" />
                <Text style={styles.activateBtnText}>Verify & Unlock Device</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Check Remote Approval */}
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={handleRefresh}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <>
              <Ionicons name="refresh" size={16} color={colors.primary} />
              <Text style={styles.refreshBtnText}>Check If Admin Approved Remotely</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0f19',
  },
  scroll: {
    padding: 24,
    paddingTop: 48,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f9fafb',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  row: {
    marginVertical: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  modelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e5e7eb',
  },
  idBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#030712',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  idText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#93c5fd',
    flex: 1,
    marginRight: 8,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    borderRadius: 6,
  },
  copyText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginVertical: 12,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  dotWarning: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#f59e0b',
  },
  badgeTextWarning: {
    fontSize: 12,
    fontWeight: '700',
    color: '#f59e0b',
  },
  whatsappBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25D366',
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#25D366',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  whatsappBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  formCard: {
    width: '100%',
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f9fafb',
    marginBottom: 4,
  },
  formHelp: {
    fontSize: 13,
    color: '#9ca3af',
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#030712',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.4)',
    borderRadius: 10,
    padding: 14,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#fff',
    textAlign: 'center',
    letterSpacing: 2,
    marginBottom: 16,
  },
  activateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6366f1',
    paddingVertical: 14,
    borderRadius: 10,
  },
  activateBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  refreshBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
});
