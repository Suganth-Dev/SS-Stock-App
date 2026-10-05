import { companyRepository, type Company } from '../db/repositories/companyRepository';
import { unitService } from './unitService';
import { imageService } from './imageService';

export interface CreateCompanyInput {
  name: string;
  businessType?: string;
  phone?: string;
}

export interface UpdateCompanyInput {
  name: string;
  businessType?: string;
  phone?: string;
  email?: string;
  address?: string;
  gstNumber?: string;
  financialYearStartMonth: number;
}

export interface PaymentSettingsInput {
  cashOpeningBalance: number;
  bankOpeningBalance: number;
  upiOpeningBalance: number;
  otherOpeningBalance: number;
}

export interface GstSettingsInput {
  gstNumber?: string;
  defaultGstRate?: number | null;
}

export interface NotificationSettingsInput {
  lowStockAlertsEnabled: boolean;
  outOfStockAlertsEnabled: boolean;
  notificationSoundEnabled: boolean;
  notificationVibrationEnabled: boolean;
  defaultLowStockThreshold: number;
}

export interface InvoiceSettingsInput {
  invoicePrefix: string;
  invoiceNextNumber: number;
  invoiceShowGst: boolean;
  invoiceShowHsn: boolean;
  invoiceShowMrp: boolean;
  invoiceShowCustomerAddress: boolean;
  invoiceShowSignature: boolean;
  invoiceFooterMessage: string;
}

function nullableTrim(value: string | undefined): string | null {
  return value?.trim() || null;
}

/** Re-derives logoUri against the current install's document directory — see imageService.resolveUri. */
function withResolvedLogo(company: Company): Company {
  return { ...company, logoUri: imageService.resolveUri(company.logoUri) };
}

export const companyService = {
  async listCompanies(): Promise<Company[]> {
    const rows = await companyRepository.list();
    return rows.map(withResolvedLogo);
  },

  async getCompany(id: number): Promise<Company | undefined> {
    const row = await companyRepository.getById(id);
    return row ? withResolvedLogo(row) : undefined;
  },

  async createCompany(input: CreateCompanyInput): Promise<Company> {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Business name is required');
    }
    const company = await companyRepository.create({
      name,
      businessType: nullableTrim(input.businessType),
      phone: nullableTrim(input.phone),
    });
    // Every business needs at least one unit to create its first item against (Phase 4).
    await unitService.seedDefaultUnit(company.id);
    return withResolvedLogo(company);
  },

  async updateCompany(id: number, input: UpdateCompanyInput): Promise<Company> {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Business name is required');
    }
    if (!Number.isInteger(input.financialYearStartMonth) || input.financialYearStartMonth < 1 || input.financialYearStartMonth > 12) {
      throw new Error('Financial year start month must be between January and December');
    }

    const updated = await companyRepository.update(id, {
      name,
      businessType: nullableTrim(input.businessType),
      phone: nullableTrim(input.phone),
      email: nullableTrim(input.email),
      address: nullableTrim(input.address),
      gstNumber: nullableTrim(input.gstNumber),
      financialYearStartMonth: input.financialYearStartMonth,
    });
    return withResolvedLogo(updated);
  },

  async updateInvoiceSettings(id: number, input: InvoiceSettingsInput): Promise<Company> {
    if (!Number.isFinite(input.invoiceNextNumber) || input.invoiceNextNumber < 1) {
      throw new Error('Next invoice number must be at least 1');
    }
    const updated = await companyRepository.update(id, {
      invoicePrefix: input.invoicePrefix.trim() || 'INV',
      invoiceNextNumber: Math.trunc(input.invoiceNextNumber),
      invoiceShowGst: input.invoiceShowGst,
      invoiceShowHsn: input.invoiceShowHsn,
      invoiceShowMrp: input.invoiceShowMrp,
      invoiceShowCustomerAddress: input.invoiceShowCustomerAddress,
      invoiceShowSignature: input.invoiceShowSignature,
      invoiceFooterMessage: input.invoiceFooterMessage.trim() || 'Thank You For Your Business!',
    });
    return withResolvedLogo(updated);
  },

  async updatePaymentSettings(id: number, input: PaymentSettingsInput): Promise<Company> {
    for (const [key, value] of Object.entries(input)) {
      if (!Number.isFinite(value)) {
        throw new Error(`${key} must be a valid number`);
      }
    }
    const updated = await companyRepository.update(id, {
      cashOpeningBalance: input.cashOpeningBalance,
      bankOpeningBalance: input.bankOpeningBalance,
      upiOpeningBalance: input.upiOpeningBalance,
      otherOpeningBalance: input.otherOpeningBalance,
    });
    return withResolvedLogo(updated);
  },

  async updateGstSettings(id: number, input: GstSettingsInput): Promise<Company> {
    if (input.defaultGstRate != null && (!Number.isFinite(input.defaultGstRate) || input.defaultGstRate < 0)) {
      throw new Error('Default GST rate must be 0 or more');
    }
    const updated = await companyRepository.update(id, {
      gstNumber: nullableTrim(input.gstNumber),
      defaultGstRate: input.defaultGstRate ?? null,
    });
    return withResolvedLogo(updated);
  },

  async updateNotificationSettings(id: number, input: NotificationSettingsInput): Promise<Company> {
    if (!Number.isInteger(input.defaultLowStockThreshold) || input.defaultLowStockThreshold < 0) {
      throw new Error('Default stock alert level must be 0 or more');
    }
    const updated = await companyRepository.update(id, {
      lowStockAlertsEnabled: input.lowStockAlertsEnabled,
      outOfStockAlertsEnabled: input.outOfStockAlertsEnabled,
      notificationSoundEnabled: input.notificationSoundEnabled,
      notificationVibrationEnabled: input.notificationVibrationEnabled,
      defaultLowStockThreshold: input.defaultLowStockThreshold,
    });
    return withResolvedLogo(updated);
  },

  async setDefaultPrinter(id: number, printer: { id: string; name: string } | null): Promise<Company> {
    const updated = await companyRepository.update(id, {
      thermalPrinterId: printer?.id ?? null,
      thermalPrinterName: printer?.name ?? null,
    });
    return withResolvedLogo(updated);
  },

  async updateLogo(id: number, logoUri: string | null): Promise<Company> {
    const updated = await companyRepository.update(id, { logoUri });
    return withResolvedLogo(updated);
  },

  async archiveCompany(id: number): Promise<void> {
    const activeCount = await companyRepository.countActive();
    if (activeCount <= 1) {
      throw new Error('You must keep at least one business — add another before archiving this one.');
    }
    await companyRepository.archive(id);
  },
};
