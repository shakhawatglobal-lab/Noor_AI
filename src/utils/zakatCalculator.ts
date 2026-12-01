export type CurrencyCode = 'BDT' | 'USD' | 'GBP' | 'SAR' | 'EUR' | 'AED' | 'MYR' | 'INR';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
}

export const SUPPORTED_CURRENCIES: CurrencyConfig[] = [
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', locale: 'en-US' },
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', locale: 'en-US' },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', locale: 'en-US' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', locale: 'en-MY' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
];

export type WeightUnit = 'gram' | 'tola' | 'vori' | 'ounce';

export const WEIGHT_UNIT_TO_GRAMS: Record<WeightUnit, number> = {
  gram: 1,
  tola: 11.6638038,
  vori: 11.664,
  ounce: 31.1034768,
};

export type GoldPurity = '24K' | '22K' | '21K' | '18K';
export const GOLD_PURITY_FACTOR: Record<GoldPurity, number> = {
  '24K': 1,
  '22K': 22 / 24,
  '21K': 21 / 24,
  '18K': 18 / 24,
};

export type SilverPurity = '999' | '925' | '900';
export const SILVER_PURITY_FACTOR: Record<SilverPurity, number> = {
  '999': 1,
  '925': 0.925,
  '900': 0.9,
};

export type NisabWeightStandard = 'classical_87_48' | 'modern_85';

export const NISAB_WEIGHTS_GRAMS: Record<
  NisabWeightStandard,
  { goldGrams: number; silverGrams: number; label: string }
> = {
  classical_87_48: {
    goldGrams: 87.48,
    silverGrams: 612.36,
    label: 'Classical (87.48g Gold / 612.36g Silver)',
  },
  modern_85: {
    goldGrams: 85,
    silverGrams: 595,
    label: 'Standard Metric (85g Gold / 595g Silver)',
  },
};

export interface ZakatInputs {
  currency: CurrencyCode;
  nisabBasis: 'silver' | 'gold';
  nisabWeightStandard: NisabWeightStandard;

  // User-provided bullion prices (NEVER auto-fabricated as live market data)
  goldPricePerUnit: number;
  goldPriceUnit: WeightUnit;
  silverPricePerUnit: number;
  silverPriceUnit: WeightUnit;

  // Assets
  personalCash: number;
  bankSavings: number;
  goldWeight: number;
  goldWeightUnit: WeightUnit;
  goldPurity: GoldPurity;
  silverWeight: number;
  silverWeightUnit: WeightUnit;
  silverPurity: SilverPurity;
  businessInventory: number;
  tradeReceivables: number;
  eligibleInvestments: number;
  otherZakatableAssets: number;

  // Deductions
  shortTermDebtsDue: number;
}

export interface ZakatBreakdown {
  currency: CurrencyCode;
  nisabBasis: 'silver' | 'gold';
  nisabWeightGrams: number;
  goldPricePerGram: number;
  silverPricePerGram: number;

  pureGoldGrams: number;
  pureSilverGrams: number;
  goldValue: number;
  silverValue: number;

  assetBreakdown: {
    personalCash: number;
    bankSavings: number;
    goldValue: number;
    silverValue: number;
    businessInventory: number;
    tradeReceivables: number;
    eligibleInvestments: number;
    otherZakatableAssets: number;
  };

  totalGrossAssets: number;
  shortTermDebtsDue: number;
  netZakatableWealth: number;
  nisabThreshold: number;
  nisabCalculable: boolean;
  isEligible: boolean;
  zakatRate: number;
  zakatDue: number;
  validationWarnings: string[];
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundWeight(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function createDefaultZakatInputs(currency: CurrencyCode = 'BDT'): ZakatInputs {
  return {
    currency,
    nisabBasis: 'silver',
    nisabWeightStandard: 'classical_87_48',
    goldPricePerUnit: 0,
    goldPriceUnit: 'gram',
    silverPricePerUnit: 0,
    silverPriceUnit: 'gram',
    personalCash: 0,
    bankSavings: 0,
    goldWeight: 0,
    goldWeightUnit: 'gram',
    goldPurity: '22K',
    silverWeight: 0,
    silverWeightUnit: 'gram',
    silverPurity: '925',
    businessInventory: 0,
    tradeReceivables: 0,
    eligibleInvestments: 0,
    otherZakatableAssets: 0,
    shortTermDebtsDue: 0,
  };
}

export function calculateZakat(raw: ZakatInputs): ZakatBreakdown {
  const warnings: string[] = [];

  const personalCash = sanitizeNonNegative(raw.personalCash);
  const bankSavings = sanitizeNonNegative(raw.bankSavings);
  const businessInventory = sanitizeNonNegative(raw.businessInventory);
  const tradeReceivables = sanitizeNonNegative(raw.tradeReceivables);
  const eligibleInvestments = sanitizeNonNegative(raw.eligibleInvestments);
  const otherZakatableAssets = sanitizeNonNegative(raw.otherZakatableAssets);
  const shortTermDebtsDue = sanitizeNonNegative(raw.shortTermDebtsDue);

  const goldWeight = sanitizeNonNegative(raw.goldWeight);
  const silverWeight = sanitizeNonNegative(raw.silverWeight);
  const goldPricePerUnit = sanitizeNonNegative(raw.goldPricePerUnit);
  const silverPricePerUnit = sanitizeNonNegative(raw.silverPricePerUnit);

  const goldPricePerGram =
    goldPricePerUnit / WEIGHT_UNIT_TO_GRAMS[raw.goldPriceUnit];
  const silverPricePerGram =
    silverPricePerUnit / WEIGHT_UNIT_TO_GRAMS[raw.silverPriceUnit];

  const pureGoldGrams = roundWeight(
    goldWeight *
      WEIGHT_UNIT_TO_GRAMS[raw.goldWeightUnit] *
      GOLD_PURITY_FACTOR[raw.goldPurity]
  );
  const pureSilverGrams = roundWeight(
    silverWeight *
      WEIGHT_UNIT_TO_GRAMS[raw.silverWeightUnit] *
      SILVER_PURITY_FACTOR[raw.silverPurity]
  );

  if (goldWeight > 0 && goldPricePerUnit <= 0) {
    warnings.push(
      'Gold weight entered without a manual 24K gold price; gold valuation is currently 0.'
    );
  }
  if (silverWeight > 0 && silverPricePerUnit <= 0) {
    warnings.push(
      'Silver weight entered without a manual fine silver price; silver valuation is currently 0.'
    );
  }

  const goldValue = roundCurrency(pureGoldGrams * goldPricePerGram);
  const silverValue = roundCurrency(pureSilverGrams * silverPricePerGram);

  const totalGrossAssets = roundCurrency(
    personalCash +
      bankSavings +
      goldValue +
      silverValue +
      businessInventory +
      tradeReceivables +
      eligibleInvestments +
      otherZakatableAssets
  );

  const netZakatableWealth = roundCurrency(
    Math.max(0, totalGrossAssets - shortTermDebtsDue)
  );

  const weights = NISAB_WEIGHTS_GRAMS[raw.nisabWeightStandard];
  const nisabWeightGrams =
    raw.nisabBasis === 'silver' ? weights.silverGrams : weights.goldGrams;
  const nisabMetalPricePerGram =
    raw.nisabBasis === 'silver' ? silverPricePerGram : goldPricePerGram;

  const nisabCalculable = nisabMetalPricePerGram > 0;
  if (!nisabCalculable && netZakatableWealth > 0) {
    warnings.push(
      `Enter your current local ${raw.nisabBasis === 'silver' ? 'fine silver' : '24K gold'} price to calculate the Nisab threshold.`
    );
  }

  const nisabThreshold = nisabCalculable
    ? roundCurrency(nisabWeightGrams * nisabMetalPricePerGram)
    : 0;

  const isEligible =
    nisabCalculable &&
    netZakatableWealth > 0 &&
    netZakatableWealth >= nisabThreshold;

  const zakatRate = 0.025;
  const zakatDue = isEligible ? roundCurrency(netZakatableWealth * zakatRate) : 0;

  return {
    currency: raw.currency,
    nisabBasis: raw.nisabBasis,
    nisabWeightGrams,
    goldPricePerGram,
    silverPricePerGram,
    pureGoldGrams,
    pureSilverGrams,
    goldValue,
    silverValue,
    assetBreakdown: {
      personalCash: roundCurrency(personalCash),
      bankSavings: roundCurrency(bankSavings),
      goldValue,
      silverValue,
      businessInventory: roundCurrency(businessInventory),
      tradeReceivables: roundCurrency(tradeReceivables),
      eligibleInvestments: roundCurrency(eligibleInvestments),
      otherZakatableAssets: roundCurrency(otherZakatableAssets),
    },
    totalGrossAssets,
    shortTermDebtsDue: roundCurrency(shortTermDebtsDue),
    netZakatableWealth,
    nisabThreshold,
    nisabCalculable,
    isEligible,
    zakatRate,
    zakatDue,
    validationWarnings: warnings,
  };
}

export function formatZakatCurrency(value: number, currency: CurrencyCode): string {
  const cfg =
    SUPPORTED_CURRENCIES.find((c) => c.code === currency) ?? SUPPORTED_CURRENCIES[0];
  return `${cfg.symbol}${roundCurrency(value).toLocaleString(cfg.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
