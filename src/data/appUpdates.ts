import type { AnnouncementCategory, AppAnnouncement, AppLanguage, LocalizedTextMap } from '../types/noor';

export const CURRENT_APP_VERSION = '3.0.0';
export const QALB_REBRANDING_ANNOUNCEMENT_ID = 'qalb-rebranding-v1';

/**
 * Centralized What's New & App Update Announcement Registry.
 * Add a new entry here whenever releasing a feature, UI enhancement, bug fix,
 * or important notice. Each announcement requires a unique `id`.
 */
export const APP_ANNOUNCEMENTS: AppAnnouncement[] = [
  {
    id: QALB_REBRANDING_ANNOUNCEMENT_ID,
    version: '3.0.0',
    category: 'important_notice',
    releaseDate: '2026-12-13',
    active: true,
    autoPopup: true,
    priority: 200,
    image: 'qalb-logo.jpg',
    targetRoute: { kind: 'tab', tab: 'home' },
    targetLabel: {
      en: 'Explore QALB',
      bn: 'QALB দেখুন',
      ar: 'استكشف قلب (QALB)',
    },
    title: {
      en: 'Welcome to QALB! (قلب)',
      bn: 'QALB (قلب)-এ স্বাগতম!',
      ar: 'مرحباً بكم في تطبيق قلب (QALB)!',
    },
    description: {
      en: 'Noor AI is now QALB — Connect Your Heart to Faith. While our name and visual identity have changed, our mission remains the same: helping you stay connected to your faith in every moment of daily life.',
      bn: 'নূর এআই এখন QALB (قلب) — ঈমানের সাথে হৃদয়ের সংযোগ। আমাদের নাম ও ব্র্যান্ড পরিচয় নতুন রূপ পেলেও আমাদের মূল লক্ষ্য অপরিবর্তিত রয়েছে।',
      ar: 'أصبح نور AI الآن تطبيق قلب (QALB) — اربط قلبك بالإيمان. رغم تغير الاسم والهوية البصرية، تبقى رسالتنا كما هي لخدمتك في كل لحظة.',
    },
    highlights: {
      en: [
        'A New Identity — Fresh QALB brand name, Arabic calligraphy, and modern visual experience',
        'Quran & Learning — Holy Quran, translations, pronunciation, lessons, and quizzes',
        'Prayer & Worship — Prayer times, Adhan notifications, Qibla, Tasbih, and daily worship',
        'Islamic Lifestyle — Hijri calendar, Zakat tools, and useful Islamic resources',
        'AI Islamic Companion — Continue exploring Islamic knowledge and asking questions',
      ],
      bn: [
        'নতুন ব্র্যান্ড পরিচয় — QALB (قلب) নাম, আরবি ক্যালিগ্রাফি ও আধুনিক ডিজাইন',
        'কুরআন ও শিক্ষা — পবিত্র কুরআন, অনুবাদ, উচ্চারণ, পাঠ এবং কুইজ',
        'নামাজ ও ইবাদত — নামাজের সময়সূচী, আযান সতর্কতা, কিবলা ও তাসবিহ',
        'ইসলামিক লাইফস্টাইল — হিজরি ক্যালেন্ডার, যাকাত ক্যালকুলেটর ও ইসলামিক টুলস',
        'এআই ইসলামিক সহায়ক — ইসলামিক জ্ঞান অন্বেষণ ও প্রশ্নোত্তর আগের মতোই চালু',
      ],
      ar: [
        'هوية جديدة — اسم قلب (QALB) وخط عربي أنيق وتجربة بصرية حديثة',
        'القرآن والتعلم — القرآن الكريم والتراجم والتجويد والدروس والاختبارات',
        'الصلاة والعبادة — مواقيت الصلاة والأذان والقبلة والتسبيح اليومي',
        'نمط الحياة الإسلامي — التقويم الهجري وحاسبة الزكاة والأدوات النافعة',
        'الرفيق الذكي الإسلامي — استمر في استخدام المساعد لطرح الأسئلة الشرعية',
      ],
    },
  },
  {
    id: 'noor-home-nature-2.2.0',
    version: '2.2.0',
    category: 'ui_update',
    releaseDate: '2026-12-10',
    active: true,
    autoPopup: false,
    priority: 100,
    image: 'assets/themes/noor-premium-mosque.webp',
    targetRoute: { kind: 'settings', section: 'appearance' },
    targetLabel: {
      en: 'Open Theme Studio',
      bn: 'থিম স্টুডিও খুলুন',
      ar: 'افتح استوديو المظهر',
    },
    title: {
      en: 'Nature-Integrated Home & QALB Premium 3D Theme',
      bn: 'প্রকৃতি-সংযুক্ত হোম ও QALB প্রিমিয়াম 3D থিম',
      ar: 'الواجهة الرئيسية الطبيعية وثيم قلب بريميوم 3D',
    },
    description: {
      en: 'Experience a living time-of-day sky above the illuminated mosque, luminous prayer icons, frosted glass cards, and effortless switching between Classic QALB and QALB Premium 3D.',
      bn: 'দিনের সময় অনুযায়ী পরিবর্তনশীল আকাশ, আলোকিত মসজিদের দৃশ্য, সুন্দর নামাজের আইকন এবং ক্লাসিক QALB ও প্রিমিয়াম 3D থিমের মধ্যে তাৎক্ষণিক পরিবর্তনের অভিজ্ঞতা নিন।',
      ar: 'استمتع بسماء تتغير حسب أوقات الصلاة فوق المسجد المضيء، وأيقونات صلاة زجاجية أنيقة، مع التبديل الفوري بين المظهر الكلاسيكي وثيم قلب بريميوم 3D.',
    },
    highlights: {
      en: [
        'Dynamic Fajr, Day, Maghrib & Night atmospheric hero scene',
        'Frosted 6-prayer dock with glowing active prayer focus',
        'Classic QALB remains 100% preserved & switchable anytime',
      ],
      bn: [
        'ফজর, দিন, মাগরিব ও রাতের জীবন্ত প্রাকৃতিক আকাশ',
        'সক্রিয় নামাজের উজ্জ্বল ফোকাসসহ ফ্রস্টেড ৬-ওয়াক্ত ডক',
        'ক্লাসিক QALB সম্পূর্ণ অক্ষুণ্ণ ও যেকোনো সময় পরিবর্তনযোগ্য',
      ],
      ar: [
        'مشهد جوي متغير تلقائياً للفجر والنهار والمغرب والليل',
        'شريط صلوات زجاجي بتركيز مضيء للصلاة الحالية',
        'بقاء الثيم الكلاسيكي محفوظاً وقابلاً للتبديل في أي وقت',
      ],
    },
    walkthroughSteps: [
      {
        id: 'theme-selector-step',
        targetSelector: '[data-walkthrough-id="theme-selector"]',
        title: {
          en: 'Choose Between Classic QALB & Premium 3D',
          bn: 'ক্লাসিক QALB বা প্রিমিয়াম 3D বেছে নিন',
          ar: 'اختر بين المظهر الكلاسيكي وثيم 3D',
        },
        description: {
          en: 'Select either theme card below to preview and apply it instantly across the whole app. Light and Dark color modes keep working in both.',
          bn: 'নিচের যেকোনো থিম কার্ড নির্বাচন করে পুরো অ্যাপে প্রয়োগ করুন। লাইট ও ডার্ক মোড উভয় থিমেই কাজ করে।',
          ar: 'اختر أي بطاقة مظهر أدناه لتطبيقه فوراً في التطبيق مع استمرار دعم الوضع الفاتح والداكن.',
        },
      },
      {
        id: 'home-canvas-step',
        targetSelector: '[data-walkthrough-id="nav-home-link"]',
        title: {
          en: 'Visit Your Living Home Sanctuary',
          bn: 'আপনার লাইভ হোম স্ক্রিন দেখুন',
          ar: 'تصفح الشاشة الرئيسية الحيوية',
        },
        description: {
          en: 'Return to Home anytime to enjoy the Nature-Integrated sky hero, prayer progress tracker, and instant Quran & tool shortcuts.',
          bn: 'হোম ট্যাবে ফিরে গিয়ে প্রকৃতি-সংযুক্ত আকাশ, নামাজ ট্র্যাকার এবং কুরআন শর্টকাট উপভোগ করুন।',
          ar: 'عُد إلى الرئيسية للاستمتاع بالخلفية الطبيعية ومتابعة الصلاة والوصول السريع للقرآن.',
        },
        actionRoute: { kind: 'tab', tab: 'home' },
        actionLabel: {
          en: 'Go to Home',
          bn: 'হোমে যান',
          ar: 'اذهب إلى الرئيسية',
        },
      },
    ],
  },
  {
    id: 'noor-quran-ltr-flip-2.1.0',
    version: '2.1.0',
    category: 'new_feature',
    releaseDate: '2026-12-09',
    active: true,
    autoPopup: false,
    priority: 85,
    image: 'assets/themes/noor-premium-quran-book.webp',
    targetRoute: { kind: 'quran', subView: 'printed' },
    targetLabel: {
      en: 'Open Printed Mushaf Library',
      bn: 'প্রিন্টেড কুরআন লাইব্রেরি খুলুন',
      ar: 'افتح مكتبة المصحف المطبوع',
    },
    title: {
      en: 'Realistic Left-to-Right Mushaf PDF Page Turn',
      bn: 'বাস্তবসম্মত বাম-থেকে-ডানে কুরআন PDF পৃষ্ঠা উল্টানো',
      ar: 'تقليب صفحات المصحف PDF من اليسار إلى اليمين بواقعية ثلاثية الأبعاد',
    },
    description: {
      en: 'Read printed Mushaf PDFs like a real physical book: drag naturally from the left edge toward the right with 3D fold shading, pinch zoom, and offline downloads.',
      bn: 'আসল ছাপানো কুরআনের মতো বাম পাশ থেকে ডানে টেনে ৩ডি শ্যাডো অ্যানিমেশনসহ পড়ুন। পিন্চ-টু-জুম ও অফলাইন ডাউনলোড সুবিধাও রয়েছে।',
      ar: 'اقرأ نسخ المصحف المطبوعة كتجربة الكتاب الحقيقي: اسحب من اليسار إلى اليمين بظلال ثلاثية الأبعاد وتكبير سلس مع القراءة دون إنترنت.',
    },
    highlights: {
      en: [
        'Smooth 3D physics page fold on drag or button tap',
        'Swipe Right to advance · Swipe Left for previous page',
        'Verified King Fahd Madinah & 15-Line Tajweedi Mushaf PDFs',
      ],
      bn: [
        'ড্র্যাগ বা বাটনে ট্যাপে মসৃণ ৩ডি পৃষ্ঠা উল্টানো',
        'ডানে সোয়াইপ = পরের পৃষ্ঠা · বামে সোয়াইপ = আগের পৃষ্ঠা',
        'মদিনা মুসহাফ ও ১৫-লাইন তাজভিদি কুরআন অফলাইনে সংরক্ষণ',
      ],
      ar: [
        'تأثير طي صفحات ثلاثي الأبعاد عند السحب أو النقر',
        'السحب يميناً للصفحة التالية ويساراً للصفحة السابقة',
        'نسخ معتمدة من مجمع الملك فهد والمصحف المجود دون إنترنت',
      ],
    },
    walkthroughSteps: [
      {
        id: 'printed-quran-switcher',
        targetSelector: '[data-walkthrough-id="quran-mode-switcher"]',
        title: {
          en: 'Digital & Printed Quran Modes',
          bn: 'ডিজিটাল ও প্রিন্টেড কুরআন সুইচার',
          ar: 'التبديل بين المصحف الرقمي والمطبوع',
        },
        description: {
          en: 'Switch effortlessly between interactive Surah Ayah-by-Ayah reading and realistic 3D page-turning Printed Mushaf PDFs.',
          bn: 'এখান থেকে ডিজিটাল সূরা পাঠ অথবা প্রিন্টেড PDF মুসহাফের মধ্যে সহজেই পরিবর্তন করুন।',
          ar: 'انتقل بسهولة بين قراءة السور والآيات أو مكتبة المصحف المطبوع بنظام PDF.',
        },
      },
      {
        id: 'printed-quran-gallery-step',
        targetSelector: '[data-walkthrough-id="printed-quran-gallery"]',
        title: {
          en: 'Open Any Mushaf Edition',
          bn: 'যেকোনো মুসহাফ সংস্করণ খুলুন',
          ar: 'افتح أي نسخة من المصحف',
        },
        description: {
          en: 'Tap Read or Download on any edition below, then drag a page from left to right to experience the 3D book flip.',
          bn: 'নিচের যেকোনো সংস্করণে Read বা Download চাপুন এবং বাম থেকে ডানে টেনে ৩ডি পৃষ্ঠা উল্টানো দেখুন।',
          ar: 'انقر للقراءة أو التحميل في أي نسخة ثم اسحب الصفحة من اليسار إلى اليمين لتجربة التقليب الواقعي.',
        },
      },
    ],
  },
  {
    id: 'noor-adhan-library-2.0.5',
    version: '2.0.5',
    category: 'improvement',
    releaseDate: '2026-12-08',
    active: true,
    autoPopup: false,
    priority: 70,
    targetRoute: { kind: 'settings', section: 'notifications' },
    targetLabel: {
      en: 'Explore Adhan & Reminders',
      bn: 'আযান ও রিমাইন্ডার দেখুন',
      ar: 'استكشف مكتبة الأذان والتنبيهات',
    },
    title: {
      en: 'Premium Authentic Adhan Library & Smart Reminders',
      bn: 'প্রিমিয়াম আযান অডিও লাইব্রেরি ও স্মার্ট রিমাইন্ডার',
      ar: 'مكتبة الأذان الأصيلة والتنبيهات الذكية للصلاة',
    },
    description: {
      en: 'Choose from Makkah, Madinah, Egyptian, Deep & Soft Adhan recitations, cache them offline, and receive 5-minute pre-prayer and daily Dua alerts.',
      bn: 'মক্কা, মদিনা, মিশরীয় ও প্রশান্তিময় আযান থেকে আপনার পছন্দেরটি নির্বাচন করুন, অফলাইনে সেভ করুন এবং নামাজের ৫ মিনিট আগে রিমাইন্ডার পান।',
      ar: 'اختر من تسجيلات الأذان المكي والمدني والمصري واحفظها دون إنترنت مع تنبيهات قبل الصلاة بخمس دقائق وأذكار الصباح والمساء.',
    },
    highlights: {
      en: [
        'Multiple authentic Makkah, Madinah & Egyptian Adhan styles',
        'Offline Adhan audio caching & floating mini player controls',
        '5-minute pre-prayer alerts plus morning, evening & night Duas',
      ],
      bn: [
        'মক্কা, মদিনা ও মিশরীয় ঘরানার প্রামাণিক আযান সংগ্রহ',
        'অফলাইন অডিও ক্যাশিং ও ফ্লোটিং মিনি প্লেয়ার',
        'নামাজের ৫ মিনিট আগে সতর্কতা ও সকাল-সন্ধ্যার দুআ রিমাইন্ডার',
      ],
      ar: [
        'تسجيلات متنوعة للأذان من الحرمين ومصر',
        'حفظ الصوت دون إنترنت وشريط تحكم عائم',
        'تنبيه قبل الصلاة بـ 5 دقائق وتنبيهات الأذكار اليومية',
      ],
    },
    walkthroughSteps: [
      {
        id: 'notification-settings-step',
        targetSelector: '[data-walkthrough-id="notification-settings"]',
        title: {
          en: 'Customize Prayer Alerts & Adhan',
          bn: 'নামাজের সতর্কতা ও আযান সেট করুন',
          ar: 'خصّص تنبيهات الصلاة والأذان',
        },
        description: {
          en: 'Enable browser notifications, choose Adhan or gentle chime mode, and configure pre-prayer and daily Dua reminders here.',
          bn: 'এখান থেকে পুশ নোটিফিকেশন, পছন্দের আযান ও দৈনিক দুআর সময় নির্ধারণ করুন।',
          ar: 'فعّل إشعارات الصلاة واختر صوت الأذان وتنبيهات الأذكار اليومية من هنا.',
        },
      },
    ],
  },
  {
    id: 'noor-universal-install-2.0.0',
    version: '2.0.0',
    category: 'app_update',
    releaseDate: '2026-12-06',
    active: true,
    autoPopup: false,
    priority: 55,
    image: 'assets/themes/noor-premium-mosque-day.webp',
    targetRoute: { kind: 'install' },
    targetLabel: {
      en: 'Open Install Center',
      bn: 'ইনস্টল সেন্টার খুলুন',
      ar: 'افتح مركز التثبيت',
    },
    title: {
      en: 'Universal PWA Install Center & Offline Sanctuary',
      bn: 'ইউনিভার্সাল অ্যাপ ইনস্টল সেন্টার ও অফলাইন সাপোর্ট',
      ar: 'مركز التثبيت الشامل والعمل دون إنترنت',
    },
    description: {
      en: 'Install QALB directly on Android, iPhone/iPad (Safari), or Desktop with guided steps, QR code sharing, and full offline access.',
      bn: 'অ্যান্ড্রয়েড, আইফোন বা ডেস্কটপে সরাসরি QALB অ্যাপ হিসেবে ইনস্টল করুন এবং ইন্টারনেট ছাড়াই ব্যবহার করুন।',
      ar: 'ثبّت تطبيق قلب (QALB) على أندرويد أو آيفون أو سطح المكتب بخطوات واضحة ورمز QR مع دعم العمل دون إنترنت.',
    },
    highlights: {
      en: [
        'Direct shareable /install/ page for Android, iOS & Desktop',
        'Instant QR code link sharing with family & friends',
        'Offline prayer calculations, Quran text, Tasbih & bookmarks',
      ],
      bn: [
        'অ্যান্ড্রয়েড, আইওএস ও ডেস্কটপের জন্য শেয়ারযোগ্য /install/ পেজ',
        'পরিবার ও বন্ধুদের সাথে দ্রুত QR কোড শেয়ারিং',
        'অফলাইনে নামাজের সময়, কুরআন, তাসবিহ ও বুকমার্ক সুবিধা',
      ],
      ar: [
        'صفحة /install/ مخصصة لأجهزة أندرويد وآيفون وسطح المكتب',
        'مشاركة سريعة عبر رمز QR',
        'مواقيت الصلاة والقرآن والتسبيح متاحة دون اتصال بالإنترنت',
      ],
    },
  },
];

export const CATEGORY_LABELS: Record<AnnouncementCategory, LocalizedTextMap> = {
  new_feature: {
    en: 'New Feature',
    bn: 'নতুন ফিচার',
    ar: 'ميزة جديدة',
  },
  ui_update: {
    en: 'UI Update',
    bn: 'ডিজাইন আপডেট',
    ar: 'تحديث الواجهة',
  },
  improvement: {
    en: 'Improvement',
    bn: 'উন্নয়ন',
    ar: 'تحسينات',
  },
  bug_fix: {
    en: 'Bug Fix',
    bn: 'সমস্যা সমাধান',
    ar: 'إصلاح أخطاء',
  },
  important_notice: {
    en: 'Important Notice',
    bn: 'গুরুত্বপূর্ণ বিজ্ঞপ্তি',
    ar: 'تنبيه هام',
  },
  app_update: {
    en: 'App Update',
    bn: 'অ্যাপ আপডেট',
    ar: 'تحديث التطبيق',
  },
};

export function pickLocalizedText(map: LocalizedTextMap, lang: AppLanguage): string {
  return map[lang] || map.en;
}
