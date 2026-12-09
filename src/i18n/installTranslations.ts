import type { AppLanguage } from '../types/noor';

export interface InstallCenterTranslations {
  dir: 'ltr' | 'rtl';
  backToApp: string;
  brandTitle: string;
  brandSubtitle: string;
  pwaBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  detectedLabel: string;
  recommendedTag: string;
  installedBannerTitle: string;
  installedBannerBody: string;
  installedConfirmTitle: string;
  installedConfirmBody: string;
  dismissedNote: string;
  openAppButton: string;
  chooseDeviceHeading: string;
  android: {
    title: string;
    description: string;
    installButton: string;
    installingButton: string;
    stepsButton: string;
    trustLabel: string;
    fallbackTitle: string;
    fallbackSteps: string[];
    closeFallback: string;
  };
  ios: {
    title: string;
    description: string;
    guideButton: string;
    trustLabel: string;
  };
  windows: {
    title: string;
    description: string;
    installButton: string;
    installingButton: string;
    stepsButton: string;
    trustLabel: string;
    fallbackTitle: string;
    edgeLabel: string;
    edgeSteps: string[];
    chromeLabel: string;
    chromeSteps: string[];
    pwaNote: string;
    closeFallback: string;
  };
  quickIos: {
    heading: string;
    steps: [string, string, string, string];
  };
  tutorial: {
    badge: string;
    title: string;
    subtitle: string;
    unsupportedTitle: string;
    unsupportedBody: string;
    copySafariLink: string;
    copiedSafariLink: string;
    stepPrefix: string;
    ofLabel: string;
    prevButton: string;
    nextButton: string;
    restartButton: string;
    skipButton: string;
    doneButton: string;
    completionNote: string;
    steps: [
      { title: string; summary: string; detail: string },
      { title: string; summary: string; detail: string },
      { title: string; summary: string; detail: string },
      { title: string; summary: string; detail: string },
    ];
  };
  qrPanel: {
    heading: string;
    description: string;
    copyButton: string;
    copiedButton: string;
    shareButton: string;
    sharedFeedback: string;
  };
  benefits: [
    { title: string; subtitle: string },
    { title: string; subtitle: string },
    { title: string; subtitle: string },
    { title: string; subtitle: string },
  ];
  footerTagline: string;
  deviceNames: {
    androidPhone: string;
    androidTablet: string;
    iphone: string;
    ipad: string;
    windowsPc: string;
    mac: string;
    desktop: string;
    unknown: string;
  };
  browserNames: {
    safari: string;
    chrome: string;
    edge: string;
    firefox: string;
    samsung: string;
    opera: string;
    webview: string;
    other: string;
  };
}

export const INSTALL_TRANSLATIONS: Record<AppLanguage, InstallCenterTranslations> = {
  en: {
    dir: 'ltr',
    backToApp: 'Open Noor AI',
    brandTitle: 'Noor AI',
    brandSubtitle: 'Your Islamic Companion',
    pwaBadge: 'PWA App',
    heroTitle: 'Install Noor AI',
    heroSubtitle: 'Get quick access to Quran, Prayer Times, Qibla and more!',
    detectedLabel: 'Detected',
    recommendedTag: 'For Your Device',
    installedBannerTitle: 'Noor AI is Installed on This Device',
    installedBannerBody: 'You are running Noor AI in standalone app mode with offline support ready.',
    installedConfirmTitle: 'Installation Confirmed',
    installedConfirmBody: 'Noor AI has been added to your device. Launch it anytime from your home screen or app launcher.',
    dismissedNote: 'Installation prompt was cancelled. Tap Install App whenever you are ready.',
    openAppButton: 'Open Noor AI',
    chooseDeviceHeading: 'Choose Your Device',
    android: {
      title: 'Android',
      description: 'Install directly from your browser',
      installButton: 'Install App',
      installingButton: 'Installing...',
      stepsButton: 'Chrome Guide',
      trustLabel: 'One Tap Install',
      fallbackTitle: 'Install on Android Chrome / Browser',
      fallbackSteps: [
        'Open this page in Google Chrome or Samsung Internet on Android.',
        'Tap the three-dot browser menu (⋮) in the top-right corner.',
        'Select "Install app" or "Add to Home screen" and confirm.',
      ],
      closeFallback: 'Hide Steps',
    },
    ios: {
      title: 'iPhone / iOS',
      description: 'Add to Home Screen in 4 clear steps',
      guideButton: 'View Guide',
      trustLabel: 'No App Store Required',
    },
    windows: {
      title: 'Windows PC',
      description: 'Install Noor AI as a desktop app',
      installButton: 'Install App',
      installingButton: 'Installing...',
      stepsButton: 'Desktop Guide',
      trustLabel: 'Works with Edge and Chrome',
      fallbackTitle: 'Install Noor AI PWA on Windows Desktop',
      edgeLabel: 'Microsoft Edge',
      edgeSteps: [
        'Click the Menu icon (⋯) at the top right or the Install icon in the address bar.',
        'Go to Apps → "Install this site as an app" and click Install.',
      ],
      chromeLabel: 'Google Chrome',
      chromeSteps: [
        'Click the Install monitor icon in the right side of the address bar, or open Menu (⋮).',
        'Select "Cast, save, and share" → "Install page as app..." and confirm.',
      ],
      pwaNote: 'Installs directly as a lightweight standalone Progressive Web App — no separate installer download required.',
      closeFallback: 'Hide Guide',
    },
    quickIos: {
      heading: 'Quick Installation Guide for iPhone',
      steps: ['Open in Safari', 'Tap Share', 'Add to Home Screen', 'Enjoy Noor AI!'],
    },
    tutorial: {
      badge: 'iPhone & iPad Safari Guide',
      title: 'Add Noor AI to Your Home Screen',
      subtitle: 'Apple iOS requires adding web apps from Safari’s Share menu. Follow these 4 visual steps.',
      unsupportedTitle: 'Open This Page in Safari First',
      unsupportedBody: 'It looks like you are viewing this link outside Safari. Copy the installation link below and paste it into Apple Safari to see "Add to Home Screen".',
      copySafariLink: 'Copy Link for Safari',
      copiedSafariLink: 'Link Copied for Safari',
      stepPrefix: 'Step',
      ofLabel: 'of',
      prevButton: 'Previous',
      nextButton: 'Next Step',
      restartButton: 'Restart',
      skipButton: 'Skip',
      doneButton: 'Finish Guide',
      completionNote: 'After tapping "Add" inside Safari’s confirmation sheet, the Noor AI icon will appear on your iPhone or iPad Home Screen.',
      steps: [
        {
          title: 'Open in Safari',
          summary: 'Visit Noor AI Install Center in Apple Safari.',
          detail: 'Ensure the page URL is open directly inside Safari on your iPhone or iPad rather than an in-app browser.',
        },
        {
          title: 'Tap Share',
          summary: 'Tap the Share icon at the bottom of Safari.',
          detail: 'Look for the square icon with an upward arrow in Safari’s bottom bar (top right on iPad).',
        },
        {
          title: 'Add to Home Screen',
          summary: 'Scroll the Share sheet and tap "Add to Home Screen".',
          detail: 'Swipe up inside the iOS Share Sheet until you see the "+ Add to Home Screen" row and tap it.',
        },
        {
          title: 'Confirm Add',
          summary: 'Tap "Add" in the top-right corner.',
          detail: 'Keep the name "Noor AI" and tap Add. Launch Noor AI anytime directly from your Home Screen.',
        },
      ],
    },
    qrPanel: {
      heading: 'For Desktop Users',
      description: 'Scan the QR code or copy the link to install Noor AI',
      copyButton: 'Copy Link',
      copiedButton: 'Copied!',
      shareButton: 'Share',
      sharedFeedback: 'Shared!',
    },
    benefits: [
      { title: 'Secure & Safe', subtitle: 'HTTPS verified PWA' },
      { title: 'Lightweight App', subtitle: 'Fast & compact cache' },
      { title: 'Works Offline', subtitle: 'Quran, Qibla & Salah' },
      { title: 'Free Forever', subtitle: 'No store fees or ads' },
    ],
    footerTagline: 'Noor AI • Light for a Better Life',
    deviceNames: {
      androidPhone: 'Android Phone',
      androidTablet: 'Android Tablet',
      iphone: 'iPhone',
      ipad: 'iPad',
      windowsPc: 'Windows PC',
      mac: 'Mac',
      desktop: 'Desktop Browser',
      unknown: 'Web Browser',
    },
    browserNames: {
      safari: 'Safari',
      chrome: 'Chrome',
      edge: 'Microsoft Edge',
      firefox: 'Firefox',
      samsung: 'Samsung Internet',
      opera: 'Opera',
      webview: 'In-App Browser',
      other: 'Browser',
    },
  },
  bn: {
    dir: 'ltr',
    backToApp: 'নূর এআই খুলুন',
    brandTitle: 'Noor AI',
    brandSubtitle: 'আপনার ইসলামিক সহচর',
    pwaBadge: 'PWA অ্যাপ',
    heroTitle: 'নূর এআই ইনস্টল করুন',
    heroSubtitle: 'কুরআন, নামাজের সময়সূচী, কিবলা কম্পাস এবং আরও অনেক কিছু দ্রুত ব্যবহার করুন!',
    detectedLabel: 'শনাক্তকৃত ডিভাইস',
    recommendedTag: 'আপনার ডিভাইসের জন্য',
    installedBannerTitle: 'নূর এআই এই ডিভাইসে ইনস্টল করা আছে',
    installedBannerBody: 'আপনি এখন অফলাইন সুবিধাসহ পূর্ণাঙ্গ স্ট্যান্ডঅ্যালোন অ্যাপ হিসেবে নূর এআই ব্যবহার করছেন।',
    installedConfirmTitle: 'ইনস্টলেশন সম্পন্ন হয়েছে',
    installedConfirmBody: 'নূর এআই আপনার ডিভাইসে যুক্ত হয়েছে। হোম স্ক্রিন বা অ্যাপ মেনু থেকে যেকোনো সময় খুলুন।',
    dismissedNote: 'ইনস্টল প্রম্পট বাতিল করা হয়েছে। প্রস্তুত হলে আবার "অ্যাপ ইনস্টল করুন" চাপুন।',
    openAppButton: 'নূর এআই খুলুন',
    chooseDeviceHeading: 'আপনার ডিভাইস নির্বাচন করুন',
    android: {
      title: 'অ্যান্ড্রয়েড',
      description: 'ব্রাউজার থেকেই সরাসরি ইনস্টল করুন',
      installButton: 'অ্যাপ ইনস্টল করুন',
      installingButton: 'ইনস্টল হচ্ছে...',
      stepsButton: 'ক্রোম নির্দেশিকা',
      trustLabel: 'এক ট্যাপে ইনস্টল',
      fallbackTitle: 'অ্যান্ড্রয়েড ক্রোম / ব্রাউজারে ইনস্টল করুন',
      fallbackSteps: [
        'অ্যান্ড্রয়েডে Google Chrome বা Samsung Internet দিয়ে এই লিংকটি খুলুন।',
        'ব্রাউজারের উপরের ডানদিকে তিন ডট মেনু (⋮) চাপুন।',
        '"Install app" অথবা "Add to Home screen" নির্বাচন করে নিশ্চিত করুন।',
      ],
      closeFallback: 'নির্দেশিকা লুকান',
    },
    ios: {
      title: 'আইফোন / iOS',
      description: '৪টি সহজ ধাপে হোম স্ক্রিনে যোগ করুন',
      guideButton: 'নির্দেশিকা দেখুন',
      trustLabel: 'অ্যাপ স্টোর প্রয়োজন নেই',
    },
    windows: {
      title: 'উইন্ডোজ পিসি',
      description: 'ডেস্কটপ অ্যাপ হিসেবে নূর এআই ইনস্টল করুন',
      installButton: 'অ্যাপ ইনস্টল করুন',
      installingButton: 'ইনস্টল হচ্ছে...',
      stepsButton: 'ডেস্কটপ নির্দেশিকা',
      trustLabel: 'Edge এবং Chrome-এ কাজ করে',
      fallbackTitle: 'Windows ডেস্কটপে নূর এআই ইনস্টল করুন',
      edgeLabel: 'Microsoft Edge',
      edgeSteps: [
        'ডানদিকে মেনু আইকন (⋯) অথবা অ্যাড্রেস বারের Install আইকনে ক্লিক করুন।',
        'Apps → "Install this site as an app" নির্বাচন করে Install চাপুন।',
      ],
      chromeLabel: 'Google Chrome',
      chromeSteps: [
        'অ্যাড্রেস বারের ডানদিকের Install আইকন বা তিন ডট মেনু (⋮) খুলুন।',
        '"Cast, save, and share" → "Install page as app..." নির্বাচন করে নিশ্চিত করুন।',
      ],
      pwaNote: 'এটি সরাসরি নিরাপদ PWA ডেস্কটপ অ্যাপ হিসেবে ইনস্টল হয় — আলাদা কোনো .exe ফাইল ডাউনলোডের প্রয়োজন নেই।',
      closeFallback: 'নির্দেশিকা লুকান',
    },
    quickIos: {
      heading: 'আইফোনের জন্য দ্রুত ইনস্টলেশন গাইড',
      steps: ['Safari-তে খুলুন', 'Share চাপুন', 'Add to Home Screen', 'নূর এআই উপভোগ করুন!'],
    },
    tutorial: {
      badge: 'আইফোন ও আইপ্যাড Safari গাইড',
      title: 'হোম স্ক্রিনে নূর এআই যুক্ত করুন',
      subtitle: 'iOS ডিভাইসে Safari-র Share মেনু থেকে অ্যাপ যোগ করতে হয়। নিচের ৪টি ধাপ অনুসরণ করুন।',
      unsupportedTitle: 'প্রথমে লিংকটি Safari-তে খুলুন',
      unsupportedBody: 'আপনি সম্ভবত Safari ছাড়া অন্য ব্রাউজার থেকে দেখছেন। নিচের লিংকটি কপি করে Apple Safari-তে খুললে "Add to Home Screen" দেখতে পাবেন।',
      copySafariLink: 'Safari-র জন্য লিংক কপি করুন',
      copiedSafariLink: 'লিংক কপি হয়েছে',
      stepPrefix: 'ধাপ',
      ofLabel: '/',
      prevButton: 'পূর্ববর্তী',
      nextButton: 'পরবর্তী ধাপ',
      restartButton: 'আবার দেখুন',
      skipButton: 'বাদ দিন',
      doneButton: 'সম্পন্ন',
      completionNote: 'Safari-র পর্দায় ডানদিকে উপরের "Add" বোতাম চাপার পর নূর এআই আইকন আপনার হোম স্ক্রিনে যুক্ত হবে।',
      steps: [
        {
          title: 'Safari-তে খুলুন',
          summary: 'Apple Safari দিয়ে নূর এআই ইনস্টল পেজ খুলুন।',
          detail: 'ফেসবুক বা ইন-অ্যাপ ব্রাউজার না হয়ে সরাসরি Safari ব্রাউজারে এই ঠিকানাটি খোলা আছে কিনা নিশ্চিত করুন।',
        },
        {
          title: 'Share চাপুন',
          summary: 'Safari-র নিচে Share আইকনে ট্যাপ করুন।',
          detail: 'স্ক্রিনের নিচে মাঝখানে থাকা উপরের তীরচিহ্নযুক্ত বর্গাকার আইকনে (Share) ট্যাপ করুন।',
        },
        {
          title: 'Add to Home Screen',
          summary: 'তালিকায় "Add to Home Screen" বেছে নিন।',
          detail: 'শেয়ার মেনুটি উপরের দিকে স্ক্রল করে "+ Add to Home Screen" অপশনে ট্যাপ করুন।',
        },
        {
          title: 'Add নিশ্চিত করুন',
          summary: 'উপরের ডানদিকে "Add" ট্যাপ করুন।',
          detail: 'অ্যাপের নাম "Noor AI" রেখে Add চাপলেই হোম স্ক্রিনে আইকন যুক্ত হয়ে যাবে।',
        },
      ],
    },
    qrPanel: {
      heading: 'ডেস্কটপ ব্যবহারকারীদের জন্য',
      description: 'নূর এআই ইনস্টল করতে QR কোড স্ক্যান করুন অথবা লিংক কপি করুন',
      copyButton: 'লিংক কপি করুন',
      copiedButton: 'কপি হয়েছে!',
      shareButton: 'শেয়ার',
      sharedFeedback: 'শেয়ার হয়েছে!',
    },
    benefits: [
      { title: 'নিরাপদ ও সুরক্ষিত', subtitle: 'HTTPS যাচাইকৃত অ্যাপ' },
      { title: 'হালকা অ্যাপ', subtitle: 'দ্রুত ও কম মেমোরি' },
      { title: 'অফলাইনে কাজ করে', subtitle: 'কুরআন, কিবলা ও নামাজ' },
      { title: 'চিরকাল ফ্রি', subtitle: 'কোনো চার্জ বা বিজ্ঞাপন নেই' },
    ],
    footerTagline: 'Noor AI • সুন্দর জীবনের আলো',
    deviceNames: {
      androidPhone: 'অ্যান্ড্রয়েড ফোন',
      androidTablet: 'অ্যান্ড্রয়েড ট্যাবলেট',
      iphone: 'আইফোন',
      ipad: 'আইপ্যাড',
      windowsPc: 'উইন্ডোজ পিসি',
      mac: 'ম্যাক',
      desktop: 'ডেস্কটপ ব্রাউজার',
      unknown: 'ওয়েব ব্রাউজার',
    },
    browserNames: {
      safari: 'Safari',
      chrome: 'Chrome',
      edge: 'Microsoft Edge',
      firefox: 'Firefox',
      samsung: 'Samsung Internet',
      opera: 'Opera',
      webview: 'ইন-অ্যাপ ব্রাউজার',
      other: 'ব্রাউজার',
    },
  },
  ar: {
    dir: 'rtl',
    backToApp: 'فتح نور AI',
    brandTitle: 'Noor AI',
    brandSubtitle: 'رفيقك الإسلامي المتكامل',
    pwaBadge: 'تطبيق PWA',
    heroTitle: 'تثبيت نور AI',
    heroSubtitle: 'احصل على وصول سريع للقرآن الكريم، مواقيت الصلاة، اتجاه القبلة والمزيد!',
    detectedLabel: 'الجهاز المكتشف',
    recommendedTag: 'مناسب لجهازك',
    installedBannerTitle: 'تطبيق نور AI مثبت على هذا الجهاز',
    installedBannerBody: 'التطبيق يعمل الآن في الوضع المستقل مع دعم العمل دون اتصال بالإنترنت.',
    installedConfirmTitle: 'تم تأكيد التثبيت',
    installedConfirmBody: 'تمت إضافة نور AI إلى جهازك. يمكنك فتحه في أي وقت من الشاشة الرئيسية.',
    dismissedNote: 'تم إلغاء نافذة التثبيت. اضغط على تثبيت التطبيق متى كنت مستعداً.',
    openAppButton: 'فتح نور AI',
    chooseDeviceHeading: 'اختر جهازك',
    android: {
      title: 'أندرويد',
      description: 'ثبّت التطبيق مباشرة من المتصفح',
      installButton: 'تثبيت التطبيق',
      installingButton: 'جارٍ التثبيت...',
      stepsButton: 'دليل كروم',
      trustLabel: 'تثبيت بنقرة واحدة',
      fallbackTitle: 'التثبيت عبر متصفح أندرويد',
      fallbackSteps: [
        'افتح هذه الصفحة في متصفح Google Chrome أو Samsung Internet.',
        'اضغط على قائمة النقاط الثلاث (⋮) في أعلى المتصفح.',
        'اختر "تثبيت التطبيق" أو "الإضافة إلى الشاشة الرئيسية" ثم أكّد.',
      ],
      closeFallback: 'إخفاء الخطوات',
    },
    ios: {
      title: 'آيفون / iOS',
      description: 'أضفه للشاشة الرئيسية في ٤ خطوات',
      guideButton: 'عرض الدليل',
      trustLabel: 'لا حاجة لمتجر التطبيقات',
    },
    windows: {
      title: 'كمبيوتر ويندوز',
      description: 'ثبّت نور AI كتطبيق سطح مكتب',
      installButton: 'تثبيت التطبيق',
      installingButton: 'جارٍ التثبيت...',
      stepsButton: 'دليل الكمبيوتر',
      trustLabel: 'يعمل مع Edge و Chrome',
      fallbackTitle: 'تثبيت نور AI على كمبيوتر ويندوز',
      edgeLabel: 'Microsoft Edge',
      edgeSteps: [
        'اضغط على أيقونة التثبيت في شريط العنوان أو قائمة (⋯) أعلى المتصفح.',
        'اختر Apps ← "Install this site as an app" ثم اضغط تثبيت.',
      ],
      chromeLabel: 'Google Chrome',
      chromeSteps: [
        'اضغط على أيقونة التثبيت في شريط العنوان أو افتح قائمة (⋮).',
        'اختر "الحفظ والمشاركة" ← "تثبيت الصفحة كتطبيق..." ثم أكّد.',
      ],
      pwaNote: 'يُثبّت مباشرة كتطبيق ويب تقدمي مستقل وخفيف دون تحميل ملف تثبيت خارجي.',
      closeFallback: 'إخفاء الدليل',
    },
    quickIos: {
      heading: 'دليل التثبيت السريع لأجهزة آيفون',
      steps: ['افتح في Safari', 'اضغط مشاركة', 'الإضافة للشاشة الرئيسية', 'استمتع بنور AI!'],
    },
    tutorial: {
      badge: 'دليل Safari لآيفون وآيباد',
      title: 'أضف نور AI إلى شاشتك الرئيسية',
      subtitle: 'يتطلب نظام iOS الإضافة يدوياً من قائمة المشاركة في Safari عبر الخطوات الأربع التالية.',
      unsupportedTitle: 'افتح الرابط في متصفح Safari أولاً',
      unsupportedBody: 'يبدو أنك تستخدم متصفحاً آخر. انسخ الرابط أدناه وافتحه في Apple Safari لتظهر ميزة "إضافة إلى الشاشة الرئيسية".',
      copySafariLink: 'نسخ رابط Safari',
      copiedSafariLink: 'تم نسخ الرابط',
      stepPrefix: 'الخطوة',
      ofLabel: 'من',
      prevButton: 'السابق',
      nextButton: 'التالي',
      restartButton: 'إعادة',
      skipButton: 'تخطي',
      doneButton: 'إنهاء الدليل',
      completionNote: 'بعد الضغط على "إضافة" داخل نافذة Safari، سيظهر شعار نور AI مباشرة على شاشتك الرئيسية.',
      steps: [
        {
          title: 'افتح في Safari',
          summary: 'افتح صفحة تثبيت نور AI في متصفح Safari.',
          detail: 'تأكد من فتح الرابط مباشرة في متصفح Safari وليس داخل متصفح تطبيقات التواصل.',
        },
        {
          title: 'اضغط مشاركة',
          summary: 'اضغط على أيقونة المشاركة في شريط Safari.',
          detail: 'ابحث عن رمز المربع الذي يخرج منه سهم للأعلى أسفل الشاشة (أو أعلاها في آيباد).',
        },
        {
          title: 'إضافة إلى الشاشة الرئيسية',
          summary: 'مرّر القائمة واختر "إضافة إلى الشاشة الرئيسية".',
          detail: 'اسحب قائمة المشاركة للأعلى ثم اضغط على خيار Add to Home Screen (+).',
        },
        {
          title: 'تأكيد الإضافة',
          summary: 'اضغط على زر "إضافة" (Add) في الزاوية العلوية.',
          detail: 'احتفظ بالاسم "Noor AI" واضغط Add ليظهر التطبيق فوراً على شاشتك الرئيسية.',
        },
      ],
    },
    qrPanel: {
      heading: 'لمستخدمي الكمبيوتر',
      description: 'امسح رمز QR أو انسخ الرابط لتثبيت تطبيق نور AI',
      copyButton: 'نسخ الرابط',
      copiedButton: 'تم النسخ!',
      shareButton: 'مشاركة',
      sharedFeedback: 'تمت المشاركة!',
    },
    benefits: [
      { title: 'آمن وموثوق', subtitle: 'تطبيق PWA محمي' },
      { title: 'تطبيق خفيف', subtitle: 'سريع وصغير الحجم' },
      { title: 'يعمل دون إنترنت', subtitle: 'القرآن والقبلة والصلاة' },
      { title: 'مجاني دائماً', subtitle: 'بلا رسوم أو إعلانات' },
    ],
    footerTagline: 'نور AI • نورٌ لحياةٍ أفضل',
    deviceNames: {
      androidPhone: 'هاتف أندرويد',
      androidTablet: 'جهاز أندرويد اللوحي',
      iphone: 'آيفون',
      ipad: 'آيباد',
      windowsPc: 'كمبيوتر ويندوز',
      mac: 'ماك',
      desktop: 'متصفح سطح المكتب',
      unknown: 'متصفح ويب',
    },
    browserNames: {
      safari: 'Safari',
      chrome: 'Chrome',
      edge: 'Microsoft Edge',
      firefox: 'Firefox',
      samsung: 'Samsung Internet',
      opera: 'Opera',
      webview: 'متصفح داخلي',
      other: 'المتصفح',
    },
  },
};
