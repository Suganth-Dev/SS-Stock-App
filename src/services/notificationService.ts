import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { notificationRepository, type Notification } from '../db/repositories/notificationRepository';
import { companyRepository } from '../db/repositories/companyRepository';
import type { Item } from '../db/repositories/itemRepository';
import type { StockAlertState } from '../db/schema';

const CHANNEL_ID = 'stock-alerts';
let handlerConfigured = false;

function ensureHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(vibrationEnabled: boolean): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Stock Alerts',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: vibrationEnabled ? [0, 250, 250, 250] : undefined,
    enableVibrate: vibrationEnabled,
  });
}

export const notificationService = {
  async requestPermissions(): Promise<boolean> {
    ensureHandler();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const request = await Notifications.requestPermissionsAsync();
    return request.granted;
  },

  async hasPermission(): Promise<boolean> {
    const settings = await Notifications.getPermissionsAsync();
    return settings.granted;
  },

  async listByCompany(companyId: number): Promise<Notification[]> {
    return notificationRepository.listByCompany(companyId);
  },

  async countUnread(companyId: number): Promise<number> {
    return notificationRepository.countUnread(companyId);
  },

  async markRead(id: number): Promise<void> {
    await notificationRepository.markRead(id);
  },

  async markAllRead(companyId: number): Promise<void> {
    await notificationRepository.markAllRead(companyId);
  },

  /** Fires exactly once per state transition — called only when stockService detects the alert state has actually changed. */
  async notifyStockAlert(item: Item, state: Exclude<StockAlertState, 'NORMAL'>, currentStock: number): Promise<void> {
    const company = await companyRepository.getById(item.companyId);
    if (!company) return;

    const isOutOfStock = state === 'OUT_OF_STOCK';
    if (isOutOfStock ? !company.outOfStockAlertsEnabled : !company.lowStockAlertsEnabled) {
      return;
    }

    const title = isOutOfStock ? 'Out of Stock' : 'Low Stock';
    const message = isOutOfStock ? `${item.name} is out of stock.` : `${item.name} stock is down to ${currentStock}.`;

    await notificationRepository.create({
      companyId: item.companyId,
      itemId: item.id,
      type: isOutOfStock ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      title,
      message,
    });

    ensureHandler();
    const hasPermission = await notificationService.hasPermission();
    if (!hasPermission) return;

    await ensureAndroidChannel(company.notificationVibrationEnabled);
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: message,
        sound: company.notificationSoundEnabled ? 'default' : false,
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
  },
};
