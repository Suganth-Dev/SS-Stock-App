import { itemService } from './itemService';
import { partyService } from './partyService';
import { saleService } from './saleService';
import { purchaseService } from './purchaseService';
import { categoryService } from './categoryService';

export interface SearchResultRow {
  id: number;
  title: string;
  subtitle: string;
}

export interface GlobalSearchResults {
  items: SearchResultRow[];
  parties: SearchResultRow[];
  sales: SearchResultRow[];
  purchases: SearchResultRow[];
  categories: SearchResultRow[];
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export const globalSearchService = {
  async search(companyId: number, query: string): Promise<GlobalSearchResults> {
    const trimmed = query.trim();
    if (!trimmed) {
      return { items: [], parties: [], sales: [], purchases: [], categories: [] };
    }
    const lowerQuery = trimmed.toLowerCase();
    const matches = (text: string) => text.toLowerCase().includes(lowerQuery);

    const [items, parties, sales, purchases, categories] = await Promise.all([
      itemService.listItems(companyId, { search: trimmed }),
      partyService.listParties(companyId),
      saleService.listSales(companyId),
      purchaseService.listPurchases(companyId),
      categoryService.listCategories(companyId),
    ]);

    const partyNameById = new Map(parties.map((p) => [p.id, p.name]));
    const matchingParties = parties.filter((party) => matches(party.name) || (party.mobile != null && matches(party.mobile)));
    const matchingSales = sales.filter(
      (sale) => matches(sale.invoiceNumber) || (sale.partyId != null && matches(partyNameById.get(sale.partyId) ?? '')),
    );
    const matchingPurchases = purchases.filter(
      (purchase) =>
        matches(purchase.purchaseNumber) || (purchase.partyId != null && matches(partyNameById.get(purchase.partyId) ?? '')),
    );
    const matchingCategories = categories.filter((category) => matches(category.name));

    return {
      items: items.slice(0, 10).map((item) => ({
        id: item.id,
        title: item.name,
        subtitle: `${formatCurrency(item.sellingPrice)}${item.barcode ? ` · ${item.barcode}` : ''}`,
      })),
      parties: matchingParties.slice(0, 10).map((party) => ({
        id: party.id,
        title: party.name,
        subtitle: party.mobile || party.type.charAt(0).toUpperCase() + party.type.slice(1),
      })),
      sales: matchingSales.slice(0, 10).map((sale) => ({
        id: sale.id,
        title: sale.invoiceNumber,
        subtitle: `${formatCurrency(sale.total)} · ${sale.invoiceDate.toLocaleDateString()}`,
      })),
      purchases: matchingPurchases.slice(0, 10).map((purchase) => ({
        id: purchase.id,
        title: purchase.purchaseNumber,
        subtitle: `${formatCurrency(purchase.total)} · ${purchase.purchaseDate.toLocaleDateString()}`,
      })),
      categories: matchingCategories.slice(0, 10).map((category) => ({
        id: category.id,
        title: category.name,
        subtitle: 'Category',
      })),
    };
  },
};
