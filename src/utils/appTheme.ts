import type { AppLanguage, AppThemeId } from '../types/noor';

export interface AppThemeDefinition {
  id: AppThemeId;
  name: Record<AppLanguage, string>;
  badge: Record<AppLanguage, string>;
  tagline: Record<AppLanguage, string>;
  description: Record<AppLanguage, string>;
  accentSwatch: [string, string, string];
}

export const DEFAULT_APP_THEME: AppThemeId = 'classic';

export function normalizeAppTheme(value: unknown): AppThemeId {
  return value === 'premium-3d' ? 'premium-3d' : 'classic';
}

export const APP_THEMES: AppThemeDefinition[] = [
  {
    id: 'classic',
    name: {
      en: 'Classic Noor',
      bn: 'ক্লাসিক নূর',
      ar: 'نور الكلاسيكي',
    },
    badge: {
      en: 'Original Default',
      bn: 'মূল ডিজাইন',
      ar: 'الافتراضي الأصلي',
    },
    tagline: {
      en: 'Original sky & sapphire aesthetic',
      bn: 'মূল আসমানী ও নীলকান্তমণি ডিজাইন',
      ar: 'التصميم السماوي والياقوتي الأصلي',
    },
    description: {
      en: 'Preserves Noor AI’s familiar cards, typography, icons, prayer strip, and clean navigation exactly as originally crafted.',
      bn: 'নূর এআই-এর চিরচেনা কার্ড, ফন্ট, আইকন, নামাজের সময়সূচী ও নেভিগেশন সম্পূর্ণ অপরিবর্তিত রাখে।',
      ar: 'يحافظ على البطاقات والخطوط والأيقونات وجدول الصلاة والتنقل الأصلي لتطبيق نور AI كما هو.',
    },
    accentSwatch: ['#0EA5E9', '#14B8A6', '#10264A'],
  },
  {
    id: 'premium-3d',
    name: {
      en: 'Noor Premium 3D',
      bn: 'নূর প্রিমিয়াম 3D',
      ar: 'نور بريميوم ثلاثي الأبعاد',
    },
    badge: {
      en: 'New · 3D Glass',
      bn: 'নতুন · 3D গ্লাস',
      ar: 'جديد · زجاج 3D',
    },
    tagline: {
      en: 'Layered frosted glass, sunset mosque & 3D depth',
      bn: 'স্বচ্ছ গ্লাস, সূর্যাস্ত মসজিদ ও 3D গভীরতা',
      ar: 'زجاج ضبابي متدرج ومسجد الغروب وعمق ثلاثي الأبعاد',
    },
    description: {
      en: 'Transforms the entire app with luminous sky-to-ocean frosted glass, dimensional 3D controls, emerald-teal & royal-blue gradients, and sunset mosque scenery.',
      bn: 'সমস্ত অ্যাপকে উজ্জ্বল আকাশ-নীল স্বচ্ছ গ্লাস, 3D বাটন, পান্না-নীল গ্রেডিয়েন্ট ও সূর্যাস্ত মসজিদের দৃশ্যে রূপান্তর করে।',
      ar: 'يحوّل التطبيق بالكامل ببطاقات زجاجية شفافة وأزرار ثلاثية الأبعاد وتدرجات فيروزية وملكية ومشهد مسجد الغروب.',
    },
    accentSwatch: ['#2F84D6', '#10B981', '#0F2958'],
  },
];

export function getAppThemeDefinition(id: AppThemeId): AppThemeDefinition {
  return APP_THEMES.find((item) => item.id === id) ?? APP_THEMES[0];
}
