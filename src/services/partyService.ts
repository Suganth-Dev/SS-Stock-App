import { partyRepository, type ListPartiesOptions, type Party } from '../db/repositories/partyRepository';
import { activityService } from './activityService';
import type { BalanceType, PartyType } from '../db/schema';

export interface PartyFormInput {
  name: string;
  type: PartyType;
  mobile?: string | null;
  address?: string | null;
  gstNumber?: string | null;
  creditLimit?: number | null;
}

export interface CreatePartyInput extends PartyFormInput {
  openingBalance: number;
  openingBalanceType: BalanceType;
}

function validate(input: PartyFormInput) {
  if (!input.name.trim()) {
    throw new Error('Party name is required');
  }
}

function nullableTrim(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

export const partyService = {
  async listParties(companyId: number, options?: ListPartiesOptions): Promise<Party[]> {
    return partyRepository.listByCompany(companyId, options);
  },

  async getParty(id: number): Promise<Party | undefined> {
    return partyRepository.getById(id);
  },

  async createParty(companyId: number, input: CreatePartyInput): Promise<Party> {
    validate(input);
    if (!Number.isFinite(input.openingBalance) || input.openingBalance < 0) {
      throw new Error('Opening balance must be 0 or more');
    }
    const party = await partyRepository.create({
      companyId,
      name: input.name.trim(),
      type: input.type,
      mobile: nullableTrim(input.mobile),
      address: nullableTrim(input.address),
      gstNumber: nullableTrim(input.gstNumber),
      openingBalance: input.openingBalance,
      openingBalanceType: input.openingBalance > 0 ? input.openingBalanceType : null,
      creditLimit: input.creditLimit ?? null,
    });
    await activityService.log({
      companyId,
      entityType: 'party',
      entityId: party.id,
      action: 'created',
      description: `${party.name} added as a ${party.type}`,
    });
    return party;
  },

  async updateParty(id: number, input: PartyFormInput): Promise<Party> {
    validate(input);
    const existing = await partyRepository.getById(id);
    if (!existing) {
      throw new Error('Party not found');
    }
    const updated = await partyRepository.update(id, {
      name: input.name.trim(),
      type: input.type,
      mobile: nullableTrim(input.mobile),
      address: nullableTrim(input.address),
      gstNumber: nullableTrim(input.gstNumber),
      creditLimit: input.creditLimit ?? null,
    });
    await activityService.log({
      companyId: existing.companyId,
      entityType: 'party',
      entityId: id,
      action: 'field_changed',
      description: `${updated.name} details updated`,
    });
    return updated;
  },

  async archiveParty(id: number): Promise<void> {
    const existing = await partyRepository.getById(id);
    await partyRepository.archive(id);
    if (existing) {
      await activityService.log({
        companyId: existing.companyId,
        entityType: 'party',
        entityId: id,
        action: 'archived',
        description: `${existing.name} archived`,
      });
    }
  },
};
