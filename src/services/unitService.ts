import { unitRepository, type Unit } from '../db/repositories/unitRepository';

export const STANDARD_UNIT_SUGGESTIONS = [
  'Piece',
  'Box',
  'Packet',
  'Peti',
  'Bottle',
  'Pack',
  'Set',
  'Gram',
  'KG',
  'Bora',
  'ML',
  'Litre',
  'Meter',
  'KM',
  'Inch',
  'Feet',
  'Sq.Inch',
  'Sq.Ft',
  'Sq.Meter',
  'Dozen',
  'Bundle',
  'Pouch',
  'Carat',
  'Gross',
  'Minute',
  'Hour',
  'Day',
  'Month',
  'Year',
  'Service',
  'Work',
  'Pound',
  'Pair',
  'Quintal',
  'Ton',
  'Plate',
  'Person',
  'Ratti',
  'Trolley',
  'Truck',
] as const;

export const unitService = {
  async listUnits(companyId: number): Promise<Unit[]> {
    return unitRepository.listByCompany(companyId);
  },

  async addStandardUnit(companyId: number, name: string): Promise<Unit> {
    return unitRepository.create({ companyId, name, symbol: null, isCustom: false });
  },

  async addCustomUnit(companyId: number, name: string, symbol?: string): Promise<Unit> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Unit name is required');
    }
    return unitRepository.create({ companyId, name: trimmed, symbol: symbol?.trim() || null, isCustom: true });
  },

  async deleteUnit(id: number): Promise<void> {
    const usageCount = await unitRepository.countItemsUsingUnit(id);
    if (usageCount > 0) {
      throw new Error(`This unit is used by ${usageCount} item${usageCount === 1 ? '' : 's'}. Change those items' unit first.`);
    }
    await unitRepository.remove(id);
  },

  async seedDefaultUnit(companyId: number): Promise<Unit> {
    return unitRepository.create({ companyId, name: 'Piece', symbol: null, isCustom: false });
  },
};
