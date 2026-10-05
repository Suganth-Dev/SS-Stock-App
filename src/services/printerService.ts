import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, type Device } from 'react-native-ble-plx';
import { fromByteArray } from 'base64-js';

export interface DiscoveredPrinter {
  id: string;
  name: string;
}

let manager: BleManager | null = null;

function getManager(): BleManager {
  if (!manager) {
    manager = new BleManager();
  }
  return manager;
}

/**
 * There's no single GATT service/characteristic UUID standardized across BLE thermal printer
 * vendors (unlike classic Bluetooth SPP). Rather than guess a fixed list of known UUIDs and
 * risk missing unlisted hardware, this connects, discovers everything, and uses the first
 * writable characteristic found — which is how most cheap ESC/POS BLE modules expose their
 * single data-in characteristic in practice.
 */
async function findWritableCharacteristic(
  device: Device,
): Promise<{ serviceUUID: string; characteristicUUID: string; withResponse: boolean }> {
  const services = await device.services();
  for (const service of services) {
    const characteristics = await service.characteristics();
    for (const characteristic of characteristics) {
      if (characteristic.isWritableWithResponse || characteristic.isWritableWithoutResponse) {
        return {
          serviceUUID: service.uuid,
          characteristicUUID: characteristic.uuid,
          withResponse: characteristic.isWritableWithResponse,
        };
      }
    }
  }
  throw new Error('This printer does not expose a writable Bluetooth characteristic.');
}

const WRITE_CHUNK_SIZE = 180;

export const printerService = {
  async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    if (typeof Platform.Version === 'number' && Platform.Version >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      return Object.values(results).every((result) => result === PermissionsAndroid.RESULTS.GRANTED);
    }
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  },

  async isBluetoothOn(): Promise<boolean> {
    const state = await getManager().state();
    return state === 'PoweredOn';
  },

  /** Scans for nearby BLE devices; returns a function that stops the scan. */
  scanForPrinters(onFound: (printer: DiscoveredPrinter) => void, durationMs = 10000): () => void {
    const bleManager = getManager();
    const seen = new Set<string>();

    bleManager.startDeviceScan(null, { allowDuplicates: false }, (error, device) => {
      if (error || !device || !device.name || seen.has(device.id)) return;
      seen.add(device.id);
      onFound({ id: device.id, name: device.name });
    });

    const timeout = setTimeout(() => bleManager.stopDeviceScan(), durationMs);
    return () => {
      clearTimeout(timeout);
      bleManager.stopDeviceScan();
    };
  },

  async printBytes(deviceId: string, bytes: Uint8Array): Promise<void> {
    const bleManager = getManager();
    const device = await bleManager.connectToDevice(deviceId);
    await device.discoverAllServicesAndCharacteristics();
    try {
      await device.requestMTU(512);
    } catch {
      // Not every device/platform supports MTU negotiation — the default MTU still works,
      // it just means smaller write chunks, which WRITE_CHUNK_SIZE already assumes.
    }

    try {
      const { serviceUUID, characteristicUUID, withResponse } = await findWritableCharacteristic(device);
      for (let offset = 0; offset < bytes.length; offset += WRITE_CHUNK_SIZE) {
        const chunk = bytes.slice(offset, offset + WRITE_CHUNK_SIZE);
        const base64Chunk = fromByteArray(chunk);
        if (withResponse) {
          await device.writeCharacteristicWithResponseForService(serviceUUID, characteristicUUID, base64Chunk);
        } else {
          await device.writeCharacteristicWithoutResponseForService(serviceUUID, characteristicUUID, base64Chunk);
        }
      }
    } finally {
      await device.cancelConnection();
    }
  },
};
