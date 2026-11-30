import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

const CURRENCIES = [
  { code: 'BDT', symbol: '৳', defaultGoldPerGram: 11200, defaultSilverPerGram: 165 },
  { code: 'USD', symbol: '$', defaultGoldPerGram: 85, defaultSilverPerGram: 1.05 },
  { code: 'GBP', symbol: '£', defaultGoldPerGram: 68, defaultSilverPerGram: 0.85 },
  { code: 'SAR', symbol: '﷼', defaultGoldPerGram: 320, defaultSilverPerGram: 3.95 },
  { code: 'EUR', symbol: '€', defaultGoldPerGram: 79, defaultSilverPerGram: 0.98 },
];

// Standard classical Nisab weights
const GOLD_NISAB_GRAMS = 87.48;
const SILVER_NISAB_GRAMS = 612.36;

export function ZakatTool() {
  const [currencyIdx, setCurrencyIdx] = useState(0);
  const cur = CURRENCIES[currencyIdx];

  const [nisabStandard, setNisabStandard] = useState<'silver' | 'gold'>('silver');
  const [goldPricePerGram, setGoldPricePerGram] = useState(cur.defaultGoldPerGram);
  const [silverPricePerGram, setSilverPricePerGram] = useState(cur.defaultSilverPerGram);

  const [cash, setCash] = useState(0);
  const [goldGrams, setGoldGrams] = useState(0);
  const [silverGrams, setSilverGrams] = useState(0);
  const [businessAssets, setBusinessAssets] = useState(0);
  const [investments, setInvestments] = useState(0);
  const [debts, setDebts] = useState(0);

  const handleCurrencyChange = (idx: number) => {
    setCurrencyIdx(idx);
    setGoldPricePerGram(CURRENCIES[idx].defaultGoldPerGram);
    setSilverPricePerGram(CURRENCIES[idx].defaultSilverPerGram);
  };

  const goldValue = goldGrams * goldPricePerGram;
  const silverValue = silverGrams * silverPricePerGram;
  const totalAssets = cash + goldValue + silverValue + businessAssets + investments;
  const netZakatable = Math.max(0, totalAssets - debts);

  const nisabThreshold =
    nisabStandard === 'silver'
      ? SILVER_NISAB_GRAMS * silverPricePerGram
      : GOLD_NISAB_GRAMS * goldPricePerGram;

  const isEligible = netZakatable >= nisabThreshold && netZakatable > 0;
  const zakatDue = isEligible ? netZakatable * 0.025 : 0;

  const fmt = (val: number) =>
    `${cur.symbol}${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Zakat Calculator"
        subtitle="Configurable Nisab estimation for cash, gold, silver, business inventory, and investments"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Inputs */}
        <SurfaceCard className="lg:col-span-7 p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
                Currency
              </label>
              <select
                value={currencyIdx}
                onChange={(e) => handleCurrencyChange(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
              >
                {CURRENCIES.map((c, idx) => (
                  <option key={c.code} value={idx}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
                Nisab Standard
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820] min-h-[44px]">
                <button
                  type="button"
                  onClick={() => setNisabStandard('silver')}
                  className={`rounded-lg text-xs font-medium cursor-pointer ${
                    nisabStandard === 'silver'
                      ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  Silver ({SILVER_NISAB_GRAMS}g)
                </button>
                <button
                  type="button"
                  onClick={() => setNisabStandard('gold')}
                  className={`rounded-lg text-xs font-medium cursor-pointer ${
                    nisabStandard === 'gold'
                      ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  Gold ({GOLD_NISAB_GRAMS}g)
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E4E8E3] dark:border-[#1D352B]">
            <NumberField
              label={`Gold market rate (${cur.symbol}/gram)`}
              value={goldPricePerGram}
              onChange={setGoldPricePerGram}
            />
            <NumberField
              label={`Silver market rate (${cur.symbol}/gram)`}
              value={silverPricePerGram}
              onChange={setSilverPricePerGram}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E4E8E3] dark:border-[#1D352B]">
            <NumberField
              label={`Cash & Bank Savings (${cur.symbol})`}
              value={cash}
              onChange={setCash}
            />
            <NumberField
              label="Gold Owned (grams)"
              value={goldGrams}
              onChange={setGoldGrams}
            />
            <NumberField
              label="Silver Owned (grams)"
              value={silverGrams}
              onChange={setSilverGrams}
            />
            <NumberField
              label={`Business Inventory & Trade Goods (${cur.symbol})`}
              value={businessAssets}
              onChange={setBusinessAssets}
            />
            <NumberField
              label={`Eligible Investments / Shares (${cur.symbol})`}
              value={investments}
              onChange={setInvestments}
            />
            <NumberField
              label={`Short-term Debts & Deductions (${cur.symbol})`}
              value={debts}
              onChange={setDebts}
            />
          </div>
        </SurfaceCard>

        {/* Summary & Guidance */}
        <div className="lg:col-span-5 space-y-5">
          <SurfaceCard className="p-6 bg-gradient-to-br from-[#0D4A38] to-[#072B20] text-white border-0 space-y-4">
            <p className="text-xs text-emerald-200">
              Estimated Annual Zakat (2.5%)
            </p>
            <p className="font-mono-num text-4xl font-bold">
              {fmt(zakatDue)}
            </p>
            <p className="text-xs text-emerald-100/90">
              {isEligible
                ? 'Your net zakatable wealth meets or exceeds the selected Nisab threshold.'
                : 'Net zakatable wealth is currently below the selected Nisab threshold.'}
            </p>

            <div className="pt-4 border-t border-white/15 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-emerald-200/85">Total Gross Assets</span>
                <span className="font-mono-num font-semibold">{fmt(totalAssets)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-200/85">Eligible Deductions</span>
                <span className="font-mono-num font-semibold">- {fmt(debts)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-200/85">Net Zakatable Wealth</span>
                <span className="font-mono-num font-semibold">{fmt(netZakatable)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-200/85">
                  Nisab Threshold ({nisabStandard === 'silver' ? 'Silver' : 'Gold'})
                </span>
                <span className="font-mono-num font-semibold">{fmt(nisabThreshold)}</span>
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-5 space-y-2.5 text-xs leading-relaxed text-[#4F635B] dark:text-[#9CB3A8]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              <Info className="h-4 w-4 text-[#0D4A38] dark:text-emerald-400" />
              <span>Scholarly Guidance on Calculation Rules</span>
            </div>
            <p>
              Zakat becomes obligatory when net eligible wealth remains at or above Nisab for one complete lunar year (Hawl).
            </p>
            <p>
              Schools of Fiqh differ on certain details—for instance, the Hanafi school recommends the lower Silver Nisab to benefit more people in need and includes personal gold/silver jewelry, whereas the Shafi’i and other schools often exempt customary worn jewelry and assess long-term equities differently. Verify current local bullion prices and consult a qualified scholar for complex business or retirement portfolios.
            </p>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1">
        {label}
      </label>
      <input
        type="number"
        min={0}
        step="any"
        value={value === 0 ? '' : value}
        placeholder="0"
        onChange={(e) => {
          const v = Number(e.target.value);
          onChange(Number.isFinite(v) && v >= 0 ? v : 0);
        }}
        className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-mono-num text-[#0D261E] dark:text-[#ECF3EF]"
      />
    </div>
  );
}
