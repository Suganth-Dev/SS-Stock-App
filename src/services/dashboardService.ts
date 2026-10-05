import dayjs from 'dayjs';

import { saleService } from './saleService';
import { purchaseService } from './purchaseService';
import { stockService, type ItemWithStock, type StockOverview } from './stockService';
import { partyLedgerService } from './partyLedgerService';
import type { Sale } from '../db/repositories/saleRepository';
import type { Purchase } from '../db/repositories/purchaseRepository';

export type DashboardPeriod = 'today' | 'week' | 'month';

export interface DashboardSummary {
  totalSales: number;
  totalPurchases: number;
  grossProfit: number;
  totalReceivable: number;
  totalPayable: number;
  stock: StockOverview;
  recentSales: Sale[];
  recentPurchases: Purchase[];
  lowStockItems: ItemWithStock[];
}

export interface TrendPoint {
  label: string;
  value: number;
}

function getRangeStart(period: DashboardPeriod): Date {
  const now = dayjs();
  if (period === 'today') return now.startOf('day').toDate();
  if (period === 'week') return now.startOf('week').toDate();
  return now.startOf('month').toDate();
}

export const dashboardService = {
  async getSummary(companyId: number, period: DashboardPeriod): Promise<DashboardSummary> {
    const rangeStart = getRangeStart(period);
    const now = new Date();

    const [allSales, allPurchases, stock, balanceOverview, itemsWithStock] = await Promise.all([
      saleService.listSales(companyId),
      purchaseService.listPurchases(companyId),
      stockService.getCompanyStockOverview(companyId),
      partyLedgerService.getCompanyBalanceOverview(companyId),
      stockService.listItemsWithStock(companyId),
    ]);

    const salesInRange = allSales.filter(
      (sale) => sale.status === 'ACTIVE' && sale.invoiceDate >= rangeStart && sale.invoiceDate <= now,
    );
    const purchasesInRange = allPurchases.filter(
      (purchase) => purchase.status === 'ACTIVE' && purchase.purchaseDate >= rangeStart && purchase.purchaseDate <= now,
    );

    const totalSales = salesInRange.reduce((sum, sale) => sum + sale.total, 0);
    const totalPurchases = purchasesInRange.reduce((sum, purchase) => sum + purchase.total, 0);

    const lineArrays = await Promise.all(salesInRange.map((sale) => saleService.getSaleItems(sale.id)));
    const grossProfit = lineArrays.reduce(
      (sum, lines) =>
        sum + lines.reduce((lineSum, line) => lineSum + (line.sellingPriceAtSale - line.purchaseCostAtSale) * line.quantity, 0),
      0,
    );

    const recentSales = [...allSales]
      .filter((sale) => sale.status === 'ACTIVE')
      .sort((a, b) => b.invoiceDate.getTime() - a.invoiceDate.getTime())
      .slice(0, 5);

    const recentPurchases = [...allPurchases]
      .filter((purchase) => purchase.status === 'ACTIVE')
      .sort((a, b) => b.purchaseDate.getTime() - a.purchaseDate.getTime())
      .slice(0, 5);

    const lowStockItems = itemsWithStock
      .filter((item) => item.stockAlertState !== 'NORMAL')
      .sort((a, b) => a.currentStock - b.currentStock)
      .slice(0, 5);

    return {
      totalSales,
      totalPurchases,
      grossProfit,
      totalReceivable: balanceOverview.totalReceivable,
      totalPayable: balanceOverview.totalPayable,
      stock,
      recentSales,
      recentPurchases,
      lowStockItems,
    };
  },

  async getSalesTrend(companyId: number, days = 7): Promise<TrendPoint[]> {
    const allSales = await saleService.listSales(companyId);
    const activeSales = allSales.filter((sale) => sale.status === 'ACTIVE');

    const points: TrendPoint[] = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const day = dayjs().subtract(i, 'day');
      const dayStart = day.startOf('day');
      const dayEnd = day.endOf('day');
      const total = activeSales
        .filter((sale) => {
          const invoiceDate = dayjs(sale.invoiceDate);
          return !invoiceDate.isBefore(dayStart) && !invoiceDate.isAfter(dayEnd);
        })
        .reduce((sum, sale) => sum + sale.total, 0);
      points.push({ label: day.format('ddd'), value: Math.round(total) });
    }
    return points;
  },
};
