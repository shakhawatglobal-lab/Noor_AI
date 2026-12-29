import type { AppLanguage, AppThemeId } from '../types/noor';

export interface AppThemeDefinition {
  id: AppThemeId;
  name: Record<AppLanguage, string>;
  badge: Record<AppLanguage, string>;
  tagline: Record<AppLanguage, string>;
  description: Record<AppLanguage, string>;
  accentSwatch: [string, string, string];
}

export const DEFAULT_APP_THEME: AppThemeId = 'premium-3d';

export function normalizeAppTheme(value: unknown): AppThemeId {
  if (value === 'classic') return 'classic';
  if (value === 'premium-3d') return 'premium-3d';
  return DEFAULT_APP_THEME;
}

export const APP_THEMES: AppThemeDefinition[] = [
  {
    id: 'classic',
    name: {
      en: 'Classic QALB',
      bn: 'ক্লাসিক কলব (QALB)',
      ar: 'قلب الكلاسيكي',
    },
    badge: {
      en: 'Classic Design',
      bn: 'ক্লাসিক ডিজাইন',
      ar: 'التصميم الكلاسيكي',
    },
    tagline: {
      en: 'Clean sanctuary & deep sapphire aesthetic',
      bn: 'মূল আসমানী ও নীলকান্তমণি ডিজাইন',
      ar: 'التصميم السماوي والياقوتي الأصلي',
    },
    description: {
      en: 'Preserves the familiar cards, typography, icons, prayer strip, and clean navigation cleanly across every module of QALB.',
      bn: 'QALB অ্যাপের চিরচেনা কার্ড, ফন্ট, আইকন, নামাজের সময়সূচী ও নেভিগেশন সম্পূর্ণ অপরিবর্তিত রাখে।',
      ar: 'يحافظ على البطاقات والخطوط والأيقونات وجدول الصلاة والتنقل الأصلي لتطبيق قلب (QALB) كما هو.',
    },
    accentSwatch: ['#0D9488', '#092B67', '#D99B2B'],
  },
  {
    id: 'premium-3d',
    name: {
      en: 'QALB Premium 3D',
      bn: 'কলব প্রিমিয়াম 3D',
      ar: 'قلب بريميوم ثلاثي الأبعاد',
    },
    badge: {
      en: 'Default · 3D Glass',
      bn: 'ডিফল্ট · 3D গ্লাস',
      ar: 'الافتراضي · زجاج 3D',
    },
    tagline: {
      en: 'Layered frosted glass, living mosque & 3D depth',
      bn: 'স্বচ্ছ গ্লাস, জীবন্ত মসজিদ ও 3D গভীরতা',
      ar: 'زجاج ضبابي متدرج ومشهد مسجد حي وعمق ثلاثي الأبعاد',
    },
    description: {
      en: 'Transforms the entire app with luminous sky-to-ocean frosted glass, dimensional 3D controls, emerald-teal & royal-blue gradients, and living mosque scenery.',
      bn: 'সমস্ত অ্যাপকে উজ্জ্বল আকাশ-নীল স্বচ্ছ গ্লাস, 3D বাটন, পান্না-নীল গ্রেডিয়েন্ট ও জীবন্ত মসজিদের দৃশ্যে রূপান্তর করে।',
      ar: 'يحوّل التطبيق بالكامل ببطاقات زجاجية شفافة وأزرار ثلاثية الأبعاد وتدرجات فيروزية وملكية ومشهد مسجد حي.',
    },
    accentSwatch: ['#2F84D6', '#10B981', '#092B67'],
  },
];

export function getAppThemeDefinition(id: AppThemeId): AppThemeDefinition {
  return (
    APP_THEMES.find((item) => item.id === id) ??
    APP_THEMES.find((item) => item.id === DEFAULT_APP_THEME) ??
    APP_THEMES[0]
  );
}
