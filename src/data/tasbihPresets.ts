import type { TasbihItem } from '../types/noor';

export interface TasbihPresetMeta extends TasbihItem {
  transliteration: string;
  bengali: string;
  source: string;
  reference: string;
  recommendedCount?: number;
  recommendedCountNote?: string;
  isPreset: true;
}

export const VERIFIED_TASBIH_PRESETS: TasbihPresetMeta[] = [
  {
    id: 'subhanallah',
    label: 'SubhanAllah',
    arabic: 'سُبْحَانَ اللَّهِ',
    transliteration: 'SubhanAllah',
    bengali: 'সুবহানাল্লাহ',
    meaning: 'Glory be to Allah',
    source: 'Sahih Muslim',
    reference: 'Sahih Muslim 597 (Tasbih after obligatory prayers)',
    recommendedCount: 33,
    recommendedCountNote: '33 times after obligatory Salah (Sahih Muslim 597)',
    count: 0,
    target: 33,
    totalLifetime: 0,
    isPreset: true,
  },
  {
    id: 'alhamdulillah',
    label: 'Alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    transliteration: 'Alhamdulillah',
    bengali: 'আলহামদুলিল্লাহ',
    meaning: 'All praise is due to Allah',
    source: 'Sahih Muslim',
    reference: 'Sahih Muslim 597 (Tasbih after obligatory prayers)',
    recommendedCount: 33,
    recommendedCountNote: '33 times after obligatory Salah (Sahih Muslim 597)',
    count: 0,
    target: 33,
    totalLifetime: 0,
    isPreset: true,
  },
  {
    id: 'allahuakbar',
    label: 'Allahu Akbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    bengali: 'আল্লাহু আকবার',
    meaning: 'Allah is the Greatest',
    source: 'Sahih Muslim',
    reference: 'Sahih Muslim 597 (33 or 34 after obligatory prayers)',
    recommendedCount: 34,
    recommendedCountNote: '34 times to complete 100 after Salah, or 33 with Tahlil as 100th (Sahih Muslim 597)',
    count: 0,
    target: 34,
    totalLifetime: 0,
    isPreset: true,
  },
  {
    id: 'astaghfirullah',
    label: 'Astaghfirullah',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    transliteration: 'Astaghfirullah',
    bengali: 'আস্তাগফিরুল্লাহ',
    meaning: 'I seek forgiveness from Allah',
    source: 'Sahih Muslim & Sahih al-Bukhari',
    reference: 'Sahih Muslim 2702 (100/day); Sahih al-Bukhari 6307 (>70/day)',
    recommendedCount: 100,
    recommendedCountNote: 'Prophetic practice included seeking forgiveness 70–100 times daily',
    count: 0,
    target: 100,
    totalLifetime: 0,
    isPreset: true,
  },
  {
    id: 'subhanallahi-wabihamdihi',
    label: 'SubhanAllahi wa bihamdihi',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    transliteration: 'SubhanAllahi wa bihamdihi',
    bengali: 'সুবহানাল্লাহি ওয়া বিহামদিহি',
    meaning: 'Glory be to Allah and praise Him',
    source: 'Sahih al-Bukhari & Sahih Muslim',
    reference: 'Sahih al-Bukhari 6405; Sahih Muslim 2692',
    recommendedCount: 100,
    recommendedCountNote: '100 times in a day (Sahih al-Bukhari 6405)',
    count: 0,
    target: 100,
    totalLifetime: 0,
    isPreset: true,
  },
  {
    id: 'tahlil-100',
    label: 'La ilaha illallah wahdahu...',
    arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    transliteration: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ala kulli shay-in qadir',
    bengali: 'লা ইলাহা ইল্লাল্লাহু ওয়াহদাহু লা শারীকা লাহু, লাহুল মুলকু ওয়া লাহুল হামদু ওয়া হুয়া আলা কুল্লি শাইয়িন কাদীর',
    meaning: 'There is no deity worthy of worship except Allah alone without partner; to Him belongs dominion and praise, and He is over all things capable',
    source: 'Sahih al-Bukhari & Sahih Muslim',
    reference: 'Sahih al-Bukhari 3293; Sahih Muslim 2691',
    recommendedCount: 100,
    recommendedCountNote: '100 times in a day (Sahih al-Bukhari 3293; Sahih Muslim 2691)',
    count: 0,
    target: 100,
    totalLifetime: 0,
    isPreset: true,
  },
];

export const TASBIH_PRESET_MAP = new Map<string, TasbihPresetMeta>(
  VERIFIED_TASBIH_PRESETS.map((p) => [p.id, p])
);

export function mergeWithVerifiedTasbihPresets(existing: TasbihItem[]): TasbihItem[] {
  const byId = new Map(existing.map((item) => [item.id, item]));
  const mergedPresets = VERIFIED_TASBIH_PRESETS.map((preset) => {
    const saved = byId.get(preset.id);
    if (!saved) return { ...preset };
    return {
      ...preset,
      count: Math.max(0, Math.floor(Number(saved.count) || 0)),
      target: Math.max(1, Math.floor(Number(saved.target) || preset.target)),
      totalLifetime: Math.max(0, Math.floor(Number(saved.totalLifetime) || 0)),
      sessionsCompleted: Math.max(0, Math.floor(Number(saved.sessionsCompleted) || 0)),
      lastCompletedAt: saved.lastCompletedAt,
    };
  });

  const customItems = existing
    .filter((item) => !TASBIH_PRESET_MAP.has(item.id))
    .map((item) => ({
      ...item,
      isPreset: false,
      count: Math.max(0, Math.floor(Number(item.count) || 0)),
      target: Math.max(1, Math.floor(Number(item.target) || 33)),
      totalLifetime: Math.max(0, Math.floor(Number(item.totalLifetime) || 0)),
      sessionsCompleted: Math.max(0, Math.floor(Number(item.sessionsCompleted) || 0)),
    }));

  return [...mergedPresets, ...customItems];
}
