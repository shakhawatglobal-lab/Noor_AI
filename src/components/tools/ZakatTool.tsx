import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { AppLanguage } from '../../types/noor';
import {
  calculateZakat,
  createDefaultZakatInputs,
  formatZakatCurrency,
  NISAB_WEIGHTS_GRAMS,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type GoldPurity,
  type NisabWeightStandard,
  type SilverPurity,
  type WeightUnit,
  type ZakatInputs,
} from '../../utils/zakatCalculator';
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

const ZAKAT_LOCAL_DRAFT_KEY = 'noor_zakat_local_draft_v1';

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    resetBtn: string;
    currencyLabel: string;
    nisabBasisLabel: string;
    silverNisab: string;
    goldNisab: string;
    weightStdLabel: string;
    pricesHeading: string;
    manualPriceNotice: string;
    goldPriceLabel: string;
    silverPriceLabel: string;
    assetsHeading: string;
    personalCash: string;
    bankSavings: string;
    goldWeight: string;
    silverWeight: string;
    businessInventory: string;
    tradeReceivables: string;
    investments: string;
    otherAssets: string;
    deductionsHeading: string;
    shortTermDebts: string;
    deductionsNote: string;
    estimatedZakat: string;
    eligibleMsg: string;
    belowNisabMsg: string;
    missingNisabPriceMsg: string;
    breakdownHeading: string;
    grossAssets: string;
    deductions: string;
    netWealth: string;
    nisabThreshold: string;
    rateApplied: string;
    guidanceHeading: string;
    privacyHeading: string;
    saveLocalToggle: string;
    privacyBody: string;
  }
> = {
  en: {
    title: 'Zakat Calculator',
    subtitle: 'Transparent asset, purity, deduction, and Nisab calculation at 2.5%',
    resetBtn: 'Reset All',
    currencyLabel: 'Currency',
    nisabBasisLabel: 'Nisab Basis',
    silverNisab: 'Silver Nisab',
    goldNisab: 'Gold Nisab',
    weightStdLabel: 'Nisab Weight Convention',
    pricesHeading: 'Manual Bullion Prices (User-Entered — Not Live Market Data)',
    manualPriceNotice:
      'QALB does not fetch live bullion feeds. Enter your current local 24K Gold and 999 Silver rates per selected unit to calculate Nisab and precious metal value accurately.',
    goldPriceLabel: '24K Gold Rate',
    silverPriceLabel: '999 Fine Silver Rate',
    assetsHeading: 'Eligible Zakatable Assets',
    personalCash: 'Cash Held Personally',
    bankSavings: 'Bank Savings & Deposits',
    goldWeight: 'Gold Weight',
    silverWeight: 'Silver Weight',
    businessInventory: 'Business Inventory & Trade Stock',
    tradeReceivables: 'Money Owed to You (Collectible)',
    investments: 'Eligible Investments / Zakatable Share Value',
    otherAssets: 'Other Zakatable Assets',
    deductionsHeading: 'Eligible Short-Term Liabilities & Deductions',
    shortTermDebts: 'Immediate Debts & Bills Due Now',
    deductionsNote:
      'Include only debts and expenses immediately due or falling due in the current Zakat cycle. Scholars differ on deducting full multi-year loans (such as long-term mortgages); avoid deducting distant future installments without scholarly guidance.',
    estimatedZakat: 'Estimated Annual Zakat (2.5%)',
    eligibleMsg: 'Your net Zakatable wealth meets or exceeds the selected Nisab threshold.',
    belowNisabMsg: 'Net Zakatable wealth is below the selected Nisab threshold.',
    missingNisabPriceMsg: 'Enter the corresponding bullion price to evaluate the Nisab threshold.',
    breakdownHeading: 'Calculation Breakdown',
    grossAssets: 'Total Gross Zakatable Assets',
    deductions: 'Short-Term Deductions',
    netWealth: 'Net Zakatable Wealth',
    nisabThreshold: 'Nisab Threshold',
    rateApplied: 'Applied Standard Rate',
    guidanceHeading: 'Scholarly Notes & Assumptions',
    privacyHeading: 'Financial Privacy & Local Storage',
    saveLocalToggle: 'Remember entries locally in this browser',
    privacyBody:
      'Your financial entries stay strictly on your device and are never sent to QALB’s server database or Gemini AI.',
  },
  bn: {
    title: 'যাকাত ক্যালকুলেটর',
    subtitle: 'স্বচ্ছ সম্পদ, বিশুদ্ধতা, ঋণ বাদ এবং নিসাব ভিত্তিক ২.৫% যাকাত হিসাব',
    resetBtn: 'সব রিসেট করুন',
    currencyLabel: 'মুদ্রা',
    nisabBasisLabel: 'নিসাব ভিত্তি',
    silverNisab: 'রুপার নিসাব',
    goldNisab: 'স্বর্ণের নিসাব',
    weightStdLabel: 'নিসাব ওজনের মানদণ্ড',
    pricesHeading: 'স্বর্ণ ও রুপার ম্যানুয়াল বাজারদর (লাইভ দর নয়)',
    manualPriceNotice:
      'QALB স্বয়ংক্রিয়ভাবে লাইভ বাজারদর সংগ্রহ করে না। সঠিক নিসাব ও মূল্য হিসাবের জন্য আপনার এলাকার ২৪ ক্যারেট স্বর্ণ ও ৯৯৯ রুপার বর্তমান দর লিখুন।',
    goldPriceLabel: '২৪ ক্যারেট স্বর্ণের দর',
    silverPriceLabel: 'খাঁটি রুপার দর',
    assetsHeading: 'যাকাতযোগ্য সম্পদসমূহ',
    personalCash: 'হাতে থাকা নগদ অর্থ',
    bankSavings: 'ব্যাংক সঞ্চয় ও আমানত',
    goldWeight: 'স্বর্ণের ওজন',
    silverWeight: 'রুপার ওজন',
    businessInventory: 'ব্যবসায়িক পণ্য ও মজুত',
    tradeReceivables: 'পাওনা টাকা (আদায়যোগ্য)',
    investments: 'যাকাতযোগ্য বিনিয়োগ / শেয়ার',
    otherAssets: 'অন্যান্য যাকাতযোগ্য সম্পদ',
    deductionsHeading: 'প্রদেয় স্বল্পমেয়াদী ঋণ ও দায়',
    shortTermDebts: 'বর্তমানে পরিশোধযোগ্য ঋণ ও বিল',
    deductionsNote:
      'শুধুমাত্র তাৎক্ষণিক বা চলতি বছরে পরিশোধযোগ্য ঋণ বাদ দিন। দীর্ঘমেয়াদী কিস্তির সম্পূর্ণ মূলধন বাদ দেওয়ার ক্ষেত্রে আলেমদের মধ্যে মতভেদ রয়েছে।',
    estimatedZakat: 'আনুমানিক বার্ষিক যাকাত (২.৫%)',
    eligibleMsg: 'আপনার নিট যাকাতযোগ্য সম্পদ নির্বাচিত নিসাবের সমান বা বেশি।',
    belowNisabMsg: 'আপনার নিট যাকাতযোগ্য সম্পদ নির্বাচিত নিসাবের চেয়ে কম।',
    missingNisabPriceMsg: 'নিসাব মূল্যায়নের জন্য অনুগ্রহ করে ধাতুর বর্তমান দর লিখুন।',
    breakdownHeading: 'হিসাবের বিস্তারিত বিবরণ',
    grossAssets: 'মোট যাকাতযোগ্য সম্পদ',
    deductions: 'বাদযোগ্য দায়',
    netWealth: 'নিট যাকাতযোগ্য সম্পদ',
    nisabThreshold: 'নিসাব সীমা',
    rateApplied: 'প্রযোজ্য যাকাতের হার',
    guidanceHeading: 'শরয়ি নির্দেশনা ও সীমাবদ্ধতা',
    privacyHeading: 'আর্থিক গোপনীয়তা ও লোকাল স্টোরেজ',
    saveLocalToggle: 'এই ব্রাউজারে তথ্য সাময়িকভাবে মনে রাখুন',
    privacyBody:
      'আপনার আর্থিক তথ্য শুধুমাত্র আপনার ডিভাইসেই থাকে এবং কখনোই সার্ভার বা Gemini AI-তে পাঠানো হয় না।',
  },
  ar: {
    title: 'حاسبة الزكاة',
    subtitle: 'حساب شفاف للأصول والنقاء والديون المستحقة والنصاب بنسبة ٢.٥٪',
    resetBtn: 'إعادة تعيين',
    currencyLabel: 'العملة',
    nisabBasisLabel: 'معيار النصاب',
    silverNisab: 'نصاب الفضة',
    goldNisab: 'نصاب الذهب',
    weightStdLabel: 'معيار وزن النصاب',
    pricesHeading: 'أسعار الذهب والفضة (إدخال يدوي — ليست أسعاراً مباشرة)',
    manualPriceNotice:
      'لا يجلب التطبيق أسعار السوق المباشرة. يُرجى إدخال السعر المحلي الحالي للذهب عيار ٢٤ والفضة الخالصة لحساب النصاب بدقة.',
    goldPriceLabel: 'سعر الذهب عيار ٢٤',
    silverPriceLabel: 'سعر الفضة الخالصة',
    assetsHeading: 'الأصول الزكوية',
    personalCash: 'النقد المتوفر باليد',
    bankSavings: 'المدخرات والودائع البنكية',
    goldWeight: 'وزن الذهب',
    silverWeight: 'وزن الفضة',
    businessInventory: 'عروض التجارة والمخزون',
    tradeReceivables: 'الديون المرجو سدادها لك',
    investments: 'الاستثمارات والأسهم الزكوية',
    otherAssets: 'أصول زكوية أخرى',
    deductionsHeading: 'الالتزامات والديون الحالة',
    shortTermDebts: 'الديون والفواتير المستحقة حالياً',
    deductionsNote:
      'يُخصم فقط ما هو حالّ من الديون والالتزامات، وتختلف آراء الفقهاء في خصم كامل القروض طويلة الأجل.',
    estimatedZakat: 'الزكاة السنوية التقديرية (٢.٥٪)',
    eligibleMsg: 'صافي مالك الزكوي يبلغ النصاب المحدد أو يتجاوزه.',
    belowNisabMsg: 'صافي مالك الزكوي دون النصاب المحدد حالياً.',
    missingNisabPriceMsg: 'أدخل سعر المعدن المقابل لتحديد قيمة النصاب.',
    breakdownHeading: 'تفصيل الحساب',
    grossAssets: 'إجمالي الأصول الزكوية',
    deductions: 'الخصومات المستحقة',
    netWealth: 'صافي الوعاء الزكوي',
    nisabThreshold: 'حد النصاب',
    rateApplied: 'نسبة الزكاة المطبقة',
    guidanceHeading: 'تنبيهات فقهية ومنهجية',
    privacyHeading: 'الخصوصية المالية والتخزين المحلي',
    saveLocalToggle: 'حفظ المدخلات محلياً في هذا المتصفح',
    privacyBody:
      'تبقى بياناتك المالية على جهازك فقط ولا تُرسل أبداً إلى الخادم أو إلى الذكاء الاصطناعي.',
  },
};

export function ZakatTool() {
  const { preferences } = useNoor();
  const lang = preferences.language;
  const copy = COPY[lang] ?? COPY.en;
  const isRtl = lang === 'ar';

  const [rememberLocally, setRememberLocally] = useState(false);
  const [inputs, setInputs] = useState<ZakatInputs>(() => {
    try {
      const raw = localStorage.getItem(ZAKAT_LOCAL_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ZakatInputs;
        return { ...createDefaultZakatInputs(), ...parsed };
      }
    } catch {
      // ignore
    }
    return createDefaultZakatInputs('BDT');
  });

  useEffect(() => {
    try {
      if (localStorage.getItem(ZAKAT_LOCAL_DRAFT_KEY)) {
        setRememberLocally(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      if (rememberLocally) {
        localStorage.setItem(ZAKAT_LOCAL_DRAFT_KEY, JSON.stringify(inputs));
      } else {
        localStorage.removeItem(ZAKAT_LOCAL_DRAFT_KEY);
      }
    } catch {
      // ignore
    }
  }, [inputs, rememberLocally]);

  const breakdown = useMemo(() => calculateZakat(inputs), [inputs]);
  const fmt = (val: number) => formatZakatCurrency(val, inputs.currency);
  const currentCurrency =
    SUPPORTED_CURRENCIES.find((c) => c.code === inputs.currency) ??
    SUPPORTED_CURRENCIES[0];

  const patch = <K extends keyof ZakatInputs>(key: K, value: ZakatInputs[K]) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setInputs(createDefaultZakatInputs(inputs.currency));
    try {
      localStorage.removeItem(ZAKAT_LOCAL_DRAFT_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      <FeatureHeroBanner
        accent="emerald"
        compact
        arabicTitle="الزكاة والصدقات"
        title={copy.title}
        subtitle={copy.subtitle}
        icon={<Calculator className="h-5 w-5" />}
        action={
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-[#08151A] hover:border-emerald-600/45 px-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 cursor-pointer whitespace-nowrap transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{copy.resetBtn}</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration & Asset/Liability Inputs */}
        <SurfaceCard accent="emerald" className="lg:col-span-7 p-4 sm:p-6 space-y-6">
          {/* Currency, Nisab Standard & Weight Convention */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                {copy.currencyLabel}
              </label>
              <select
                value={inputs.currency}
                onChange={(e) => patch('currency', e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) · {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                {copy.nisabBasisLabel}
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/15 min-h-[44px]">
                <button
                  type="button"
                  onClick={() => patch('nisabBasis', 'silver')}
                  className={`rounded-lg px-2 py-1.5 text-[11px] sm:text-xs leading-tight font-semibold cursor-pointer transition-all ${
                    inputs.nisabBasis === 'silver'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {copy.silverNisab} (
                  {NISAB_WEIGHTS_GRAMS[inputs.nisabWeightStandard].silverGrams}g)
                </button>
                <button
                  type="button"
                  onClick={() => patch('nisabBasis', 'gold')}
                  className={`rounded-lg px-2 py-1.5 text-[11px] sm:text-xs leading-tight font-semibold cursor-pointer transition-all ${
                    inputs.nisabBasis === 'gold'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {copy.goldNisab} (
                  {NISAB_WEIGHTS_GRAMS[inputs.nisabWeightStandard].goldGrams}g)
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                {copy.weightStdLabel}
              </label>
              <select
                value={inputs.nisabWeightStandard}
                onChange={(e) =>
                  patch('nisabWeightStandard', e.target.value as NisabWeightStandard)
                }
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
              >
                {Object.entries(NISAB_WEIGHTS_GRAMS).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bullion Rates */}
          <div className="pt-4 border-t border-sky-200/70 dark:border-sky-400/15 space-y-3">
            <h3 className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.pricesHeading}
            </h3>
            <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {copy.manualPriceNotice}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                  {copy.goldPriceLabel} ({currentCurrency.symbol}/{inputs.goldPriceUnit})
                </label>
                <div className="flex gap-2">
                  <NumberInput
                    value={inputs.goldPricePerUnit}
                    onChange={(v) => patch('goldPricePerUnit', v)}
                    ariaLabel={copy.goldPriceLabel}
                  />
                  <select
                    value={inputs.goldPriceUnit}
                    onChange={(e) => patch('goldPriceUnit', e.target.value as WeightUnit)}
                    aria-label="Gold price unit"
                    className="min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                  >
                    <option value="gram">gram</option>
                    <option value="tola">tola</option>
                    <option value="vori">vori</option>
                    <option value="ounce">oz</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                  {copy.silverPriceLabel} ({currentCurrency.symbol}/{inputs.silverPriceUnit})
                </label>
                <div className="flex gap-2">
                  <NumberInput
                    value={inputs.silverPricePerUnit}
                    onChange={(v) => patch('silverPricePerUnit', v)}
                    ariaLabel={copy.silverPriceLabel}
                  />
                  <select
                    value={inputs.silverPriceUnit}
                    onChange={(e) => patch('silverPriceUnit', e.target.value as WeightUnit)}
                    aria-label="Silver price unit"
                    className="min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                  >
                    <option value="gram">gram</option>
                    <option value="tola">tola</option>
                    <option value="vori">vori</option>
                    <option value="ounce">oz</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Assets */}
          <div className="pt-4 border-t border-sky-200/70 dark:border-sky-400/15 space-y-4">
            <h3 className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.assetsHeading}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabeledNumberField
                label={`${copy.personalCash} (${currentCurrency.symbol})`}
                value={inputs.personalCash}
                onChange={(v) => patch('personalCash', v)}
              />
              <LabeledNumberField
                label={`${copy.bankSavings} (${currentCurrency.symbol})`}
                value={inputs.bankSavings}
                onChange={(v) => patch('bankSavings', v)}
              />
            </div>

            {/* Gold with Unit & Purity */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <LabeledNumberField
                  label={copy.goldWeight}
                  value={inputs.goldWeight}
                  onChange={(v) => patch('goldWeight', v)}
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                  Unit
                </label>
                <select
                  value={inputs.goldWeightUnit}
                  onChange={(e) => patch('goldWeightUnit', e.target.value as WeightUnit)}
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  <option value="gram">Gram (g)</option>
                  <option value="tola">Tola</option>
                  <option value="vori">Vori</option>
                  <option value="ounce">Troy Oz</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                  Purity
                </label>
                <select
                  value={inputs.goldPurity}
                  onChange={(e) => patch('goldPurity', e.target.value as GoldPurity)}
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  <option value="24K">24K (100% pure)</option>
                  <option value="22K">22K (91.7%)</option>
                  <option value="21K">21K (87.5%)</option>
                  <option value="18K">18K (75.0%)</option>
                </select>
              </div>
            </div>

            {/* Silver with Unit & Purity */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <LabeledNumberField
                  label={copy.silverWeight}
                  value={inputs.silverWeight}
                  onChange={(v) => patch('silverWeight', v)}
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                  Unit
                </label>
                <select
                  value={inputs.silverWeightUnit}
                  onChange={(e) => patch('silverWeightUnit', e.target.value as WeightUnit)}
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  <option value="gram">Gram (g)</option>
                  <option value="tola">Tola</option>
                  <option value="vori">Vori</option>
                  <option value="ounce">Troy Oz</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                  Purity
                </label>
                <select
                  value={inputs.silverPurity}
                  onChange={(e) => patch('silverPurity', e.target.value as SilverPurity)}
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  <option value="999">999 Fine (100%)</option>
                  <option value="925">925 Sterling (92.5%)</option>
                  <option value="900">900 Coin (90.0%)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LabeledNumberField
                label={`${copy.businessInventory} (${currentCurrency.symbol})`}
                value={inputs.businessInventory}
                onChange={(v) => patch('businessInventory', v)}
              />
              <LabeledNumberField
                label={`${copy.tradeReceivables} (${currentCurrency.symbol})`}
                value={inputs.tradeReceivables}
                onChange={(v) => patch('tradeReceivables', v)}
              />
              <LabeledNumberField
                label={`${copy.investments} (${currentCurrency.symbol})`}
                value={inputs.eligibleInvestments}
                onChange={(v) => patch('eligibleInvestments', v)}
              />
              <LabeledNumberField
                label={`${copy.otherAssets} (${currentCurrency.symbol})`}
                value={inputs.otherZakatableAssets}
                onChange={(v) => patch('otherZakatableAssets', v)}
              />
            </div>
          </div>

          {/* Deductions */}
          <div className="pt-4 border-t border-sky-200/70 dark:border-sky-400/15 space-y-3">
            <h3 className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.deductionsHeading}
            </h3>
            <LabeledNumberField
              label={`${copy.shortTermDebts} (${currentCurrency.symbol})`}
              value={inputs.shortTermDebtsDue}
              onChange={(v) => patch('shortTermDebtsDue', v)}
            />
            <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {copy.deductionsNote}
            </p>
          </div>
        </SurfaceCard>

        {/* Right: Calculation Result, Breakdown & Scholarly Disclaimers */}
        <div className="lg:col-span-5 space-y-5">
          {breakdown.validationWarnings.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-1.5 text-xs text-amber-900 dark:text-amber-200"
            >
              {breakdown.validationWarnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <SurfaceCard className="p-5 sm:p-6 bg-gradient-to-br from-emerald-500 via-teal-600 to-sky-700 text-white border-0 shadow-[0_18px_40px_-18px_rgba(16,185,129,0.5)] islamic-lattice space-y-4">
            <p className="text-xs text-emerald-100">{copy.estimatedZakat}</p>
            <p className="font-mono-num text-3xl sm:text-4xl font-bold break-words">{fmt(breakdown.zakatDue)}</p>

            <div className="flex items-start gap-2 text-xs text-emerald-50/95">
              {breakdown.isEligible ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-200 shrink-0 mt-0.5" />
              ) : (
                <Info className="h-4 w-4 text-sky-100 shrink-0 mt-0.5" />
              )}
              <span>
                {!breakdown.nisabCalculable
                  ? copy.missingNisabPriceMsg
                  : breakdown.isEligible
                    ? copy.eligibleMsg
                    : copy.belowNisabMsg}
              </span>
            </div>

            <div className="pt-4 border-t border-white/20 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-emerald-100/85">{copy.grossAssets}</span>
                <span className="font-mono-num font-semibold">
                  {fmt(breakdown.totalGrossAssets)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-emerald-100/85">{copy.deductions}</span>
                <span className="font-mono-num font-semibold">
                  - {fmt(breakdown.shortTermDebtsDue)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-emerald-100/85">{copy.netWealth}</span>
                <span className="font-mono-num font-semibold">
                  {fmt(breakdown.netZakatableWealth)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-emerald-100/85">
                  {copy.nisabThreshold} ({breakdown.nisabBasis === 'silver' ? 'Silver' : 'Gold'}{' '}
                  {breakdown.nisabWeightGrams}g)
                </span>
                <span className="font-mono-num font-semibold">
                  {breakdown.nisabCalculable ? fmt(breakdown.nisabThreshold) : 'Price needed'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-emerald-100/85">{copy.rateApplied}</span>
                <span className="font-mono-num font-semibold">2.5%</span>
              </div>
            </div>
          </SurfaceCard>

          {/* Transparent Asset Breakdown */}
          <SurfaceCard accent="emerald" className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.breakdownHeading}
            </h3>
            <div className="space-y-2 text-xs text-[#496584] dark:text-[#98B4D4]">
              <BreakdownRow label={copy.personalCash} value={fmt(breakdown.assetBreakdown.personalCash)} />
              <BreakdownRow label={copy.bankSavings} value={fmt(breakdown.assetBreakdown.bankSavings)} />
              <BreakdownRow
                label={`${copy.goldWeight} (${breakdown.pureGoldGrams}g 24K eq.)`}
                value={fmt(breakdown.assetBreakdown.goldValue)}
              />
              <BreakdownRow
                label={`${copy.silverWeight} (${breakdown.pureSilverGrams}g 999 eq.)`}
                value={fmt(breakdown.assetBreakdown.silverValue)}
              />
              <BreakdownRow
                label={copy.businessInventory}
                value={fmt(breakdown.assetBreakdown.businessInventory)}
              />
              <BreakdownRow
                label={copy.tradeReceivables}
                value={fmt(breakdown.assetBreakdown.tradeReceivables)}
              />
              <BreakdownRow
                label={copy.investments}
                value={fmt(breakdown.assetBreakdown.eligibleInvestments)}
              />
              <BreakdownRow
                label={copy.otherAssets}
                value={fmt(breakdown.assetBreakdown.otherZakatableAssets)}
              />
            </div>
          </SurfaceCard>

          {/* Scholarly Disclaimers */}
          <SurfaceCard accent="amber" className="p-5 space-y-2.5 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              <Info className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0" />
              <span>{copy.guidanceHeading}</span>
            </div>
            <p>
              Zakat (2.5% lunar-year rate) applies to eligible wealth held at or above Nisab for one full Hijri year (Hawl). Agricultural produce, livestock, and mineral extraction follow separate Zakatable rules not modeled here.
            </p>
            <p>
              Schools of Fiqh differ on Nisab preference (Silver vs Gold), worn personal jewelry, and equity valuation (full market value vs Zakatable corporate balance-sheet ratio). This tool provides an arithmetic estimate—not a fatwa. Consult a qualified scholar for complex portfolios or trusts.
            </p>
          </SurfaceCard>

          {/* Financial Privacy */}
          <SurfaceCard accent="emerald" className="p-5 space-y-3 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{copy.privacyHeading}</span>
            </div>
            <p>{copy.privacyBody}</p>
            <label className="flex items-center gap-2.5 cursor-pointer text-[#0C1E38] dark:text-[#F0F7FF]">
              <input
                type="checkbox"
                checked={rememberLocally}
                onChange={(e) => setRememberLocally(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              <span>{copy.saveLocalToggle}</span>
            </label>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}

function BreakdownRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-sky-100 dark:border-sky-400/15 last:border-0">
      <span className="truncate">{label}</span>
      <span className="font-mono-num font-medium text-[#0C1E38] dark:text-[#F0F7FF] shrink-0">
        {value}
      </span>
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  ariaLabel,
}: {
  value: number;
  onChange: (n: number) => void;
  ariaLabel: string;
}) {
  return (
    <input
      type="number"
      min={0}
      step="any"
      aria-label={ariaLabel}
      value={value === 0 ? '' : value}
      placeholder="0"
      onChange={(e) => {
        const v = Number(e.target.value);
        onChange(Number.isFinite(v) && v >= 0 ? v : 0);
      }}
      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
    />
  );
}

function LabeledNumberField({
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
      <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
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
        className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
      />
    </div>
  );
}
