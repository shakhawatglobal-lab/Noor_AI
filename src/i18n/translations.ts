import type { AppLanguage } from '../types/noor';

export interface TranslationBundle {
  appName: string;
  tagline: string;
  nav: {
    home: string;
    quran: string;
    assistant: string;
    tools: string;
    profile: string;
    openSettings: string;
  };
  status: {
    online: string;
    offline: string;
    offlineLocalActive: string;
    syncing: string;
    synced: string;
    guestMode: string;
    signedIn: string;
    updateReady: string;
    reloadNow: string;
  };
  home: {
    heroEyebrow: string;
    nextPrayer: string;
    sunrise: string;
    salahTimetable: string;
    currentLocation: string;
    changeLocation: string;
    prayerTrackerToday: string;
    continueQuran: string;
    openQuran: string;
    askAiQuick: string;
    askAiTitle: string;
    askAiPlaceholder: string;
    askAiButton: string;
    dailyTools: string;
    qiblaLabel: string;
    tasbihLabel: string;
    duaLabel: string;
    hadithLabel: string;
    zakatLabel: string;
    calendarLabel: string;
    quranReflection: string;
    hadithReflection: string;
    hoursShort: string;
    minutesShort: string;
    secondsShort: string;
    salahDone: string;
  };
  quran: {
    title: string;
    searchPlaceholder: string;
    surahsTab: string;
    offlineReady: string;
    saveOffline: string;
    savingOffline: string;
    audioCached: string;
    downloadAudio: string;
    downloadingAudio: string;
    settingsBtn: string;
    bengaliPronunciation: string;
    englishTranslit: string;
    missingBnNoticeShort: string;
    enableEnglishTranslitBtn: string;
    continueReading: string;
    playSurah: string;
    pauseAudio: string;
    offlineSurahUnavailable: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    offlineBannerTitle: string;
    offlineBannerBody: string;
    sendPlaceholder: string;
    sendButton: string;
    newChat: string;
    conversations: string;
    retryLast: string;
    crashFallbackTitle: string;
    crashFallbackBody: string;
    resetView: string;
  };
  qibla: {
    title: string;
    subtitle: string;
    bearingFromNorth: string;
    facingQibla: string;
    turnRight: string;
    turnLeft: string;
    alignHint: string;
    enableCompass: string;
    liveCompassActive: string;
    sensorUnavailable: string;
    manualDialLabel: string;
    kaabaDirection: string;
    recalibrateHint: string;
  };
  tasbih: {
    title: string;
    subtitle: string;
    tapToCount: string;
    cycleComplete: string;
    targetLabel: string;
    lifetimeLabel: string;
    sessionsLabel: string;
    undo: string;
    reset: string;
    saveSession: string;
    newCustom: string;
    recentSessions: string;
    soundOn: string;
    soundOff: string;
  };
  profile: {
    title: string;
    subtitle: string;
    installTitle: string;
    installSubtitle: string;
    installButton: string;
    installedBadge: string;
    iosInstallTitle: string;
    iosInstallStep1: string;
    iosInstallStep2: string;
    manualInstallHint: string;
    accountTitle: string;
    guestBadge: string;
    guestDescription: string;
    loginTab: string;
    registerTab: string;
    continueGoogle: string;
    emailLabel: string;
    nameLabel: string;
    passwordLabel: string;
    signInBtn: string;
    createAccountBtn: string;
    logoutBtn: string;
    logoutNote: string;
    syncNowBtn: string;
    mergeTitle: string;
    mergeBody: string;
    mergeConfirmBtn: string;
    mergeSkipBtn: string;
    appearanceTitle: string;
    darkMode: string;
    lightMode: string;
    languageTitle: string;
    offlineDataTitle: string;
    cachedSurahsCount: string;
    cachedAudioCount: string;
    savedBookmarks: string;
    savedFavorites: string;
    salahDaysLogged: string;
    lifetimeTasbih: string;
  };
  widget: {
    title: string;
    subtitle: string;
    nextPrayerLabel: string;
    scheduledTimeLabel: string;
    timeRemainingLabel: string;
    openWidgetStudio: string;
    launchWidgetMode: string;
    exitWidgetMode: string;
    installAppShortcut: string;
    installedShortcutActive: string;
    copyWidgetLink: string;
    linkCopied: string;
    saveWallpaperCard: string;
    customizeLocation: string;
    sizeCompact: string;
    sizeMedium: string;
    sizeExpanded: string;
    mobilePreviewLabel: string;
    androidStepsTitle: string;
    iosStepsTitle: string;
    desktopStepsTitle: string;
  };
}

const EN: TranslationBundle = {
  appName: 'Noor AI',
  tagline: 'Islamic Sanctuary & Verified Knowledge',
  nav: {
    home: 'Home',
    quran: 'Quran',
    assistant: 'AI Scholar',
    tools: 'Tools',
    profile: 'Profile',
    openSettings: 'Settings & Account',
  },
  status: {
    online: 'Online',
    offline: 'Offline',
    offlineLocalActive: 'Offline Mode Active · Core features & prayer engine running locally',
    syncing: 'Syncing',
    synced: 'Synced',
    guestMode: 'Guest Mode',
    signedIn: 'Synced Account',
    updateReady: 'App update ready',
    reloadNow: 'Refresh',
  },
  home: {
    heroEyebrow: 'Prayer Matrix · Offline Precision',
    nextPrayer: 'Next Salah',
    sunrise: 'Sunrise',
    salahTimetable: "Today's Prayer Timetable",
    currentLocation: 'Location',
    changeLocation: 'Adjust',
    prayerTrackerToday: 'Today’s Obligatory Salah',
    continueQuran: 'Resume Quran',
    openQuran: 'Open Reader',
    askAiQuick: 'Ask AI Scholar',
    askAiTitle: 'Quick Islamic Inquiry',
    askAiPlaceholder: 'Ask about Quran, Hadith, Salah, Zakat, or Fiqh...',
    askAiButton: 'Ask Noor AI',
    dailyTools: 'Sanctuary Modules',
    qiblaLabel: 'Qibla',
    tasbihLabel: 'Tasbih',
    duaLabel: 'Duas',
    hadithLabel: 'Hadith',
    zakatLabel: 'Zakat',
    calendarLabel: 'Hijri & Moon',
    quranReflection: 'Verified Ayah Reflection',
    hadithReflection: 'Authentic Hadith Reflection',
    hoursShort: 'h',
    minutesShort: 'm',
    secondsShort: 's',
    salahDone: 'completed',
  },
  quran: {
    title: 'Noble Quran',
    searchPlaceholder: 'Search Surah name, number, or meaning...',
    surahsTab: 'All 114 Surahs',
    offlineReady: 'Offline Ready',
    saveOffline: 'Save Offline',
    savingOffline: 'Saving...',
    audioCached: 'Audio Offline',
    downloadAudio: 'Save Audio',
    downloadingAudio: 'Caching Audio',
    settingsBtn: 'Display Layers',
    bengaliPronunciation: 'Bengali Pronunciation (উচ্চারণ)',
    englishTranslit: 'English Transliteration',
    missingBnNoticeShort: 'Verified Bengali pronunciation not bundled for this Surah',
    enableEnglishTranslitBtn: 'Show English Transliteration',
    continueReading: 'Resume Here',
    playSurah: 'Play Surah Audio',
    pauseAudio: 'Pause Audio',
    offlineSurahUnavailable:
      'Connect once to download this Surah for offline reading, or read pre-bundled Surahs (Al-Fatihah, Al-Fil, Al-Ikhlas, An-Nas).',
  },
  assistant: {
    title: 'Islamic AI Assistant',
    subtitle: 'Grounded in verified Quran, Sahih Hadith & scholarly references',
    offlineBannerTitle: 'AI Assistant Requires Internet',
    offlineBannerBody:
      'You are currently offline. Previous conversations stay readable here, while Prayer Times, Qibla, Tasbih, Verified Quran, Dua, and Hadith remain 100% available offline.',
    sendPlaceholder: 'Ask an Islamic question with authentic citations...',
    sendButton: 'Send',
    newChat: 'New Chat',
    conversations: 'Threads',
    retryLast: 'Retry',
    crashFallbackTitle: 'Assistant View Recovered',
    crashFallbackBody:
      'The AI conversation panel encountered a rendering interruption. Your saved data and all other Noor AI modules are safe.',
    resetView: 'Reload Assistant',
  },
  qibla: {
    title: 'Qibla Vector Compass',
    subtitle: 'Offline great-circle azimuth toward Al-Masjid al-Haram, Makkah',
    bearingFromNorth: 'Qibla Bearing from True North',
    facingQibla: 'Aligned with Qibla',
    turnRight: 'Rotate clockwise',
    turnLeft: 'Rotate counter-clockwise',
    alignHint: 'Hold phone flat and rotate smoothly toward the cyan Kaaba vector',
    enableCompass: 'Enable Live Compass Sensor',
    liveCompassActive: 'Live Sensor Locked',
    sensorUnavailable:
      'Live magnetometer unavailable on this device/browser. Use true bearing or the manual alignment dial below.',
    manualDialLabel: 'Manual Heading Simulator',
    kaabaDirection: 'Direction of the Holy Kaaba',
    recalibrateHint: 'Move device in a figure-8 motion if compass reading drifts',
  },
  tasbih: {
    title: 'Digital Tasbih',
    subtitle: 'Tactile orbital Dhikr counter · works 100% offline',
    tapToCount: 'Tap Circle to Count',
    cycleComplete: 'Target Reached · Alhamdulillah',
    targetLabel: 'Cycle Target',
    lifetimeLabel: 'Lifetime',
    sessionsLabel: 'Sessions',
    undo: 'Undo',
    reset: 'Reset',
    saveSession: 'Log Session',
    newCustom: 'Custom Dhikr',
    recentSessions: 'Completed Sessions',
    soundOn: 'Click Sound On',
    soundOff: 'Muted',
  },
  profile: {
    title: 'Profile & Sanctuary Hub',
    subtitle: 'Offline data control, PWA app installation & optional cloud sync',
    installTitle: 'Get Noor AI App',
    installSubtitle: 'Install on Android, desktop, or iPhone for instant offline launch.',
    installButton: 'Install Noor AI',
    installedBadge: 'Installed App',
    iosInstallTitle: 'Install on iPhone / iPad (Safari)',
    iosInstallStep1: '1. Tap the Share icon at the bottom of Safari.',
    iosInstallStep2: '2. Scroll down and tap "Add to Home Screen".',
    manualInstallHint:
      'Use your browser menu ("Install App" or "Add to Home Screen") to pin Noor AI as a standalone app.',
    accountTitle: 'Optional Account & Cloud Sync',
    guestBadge: 'Guest Mode Active',
    guestDescription:
      'You never need an account to use Noor AI. All prayers, Quran bookmarks, Tasbih & tracker data persist locally on your device.',
    loginTab: 'Sign In',
    registerTab: 'Create Account',
    continueGoogle: 'Continue with Google',
    emailLabel: 'Email Address',
    nameLabel: 'Full Name',
    passwordLabel: 'Password (min 8 chars)',
    signInBtn: 'Sign In',
    createAccountBtn: 'Create Account',
    logoutBtn: 'Sign Out (Keep Local Data)',
    logoutNote: 'Signing out never deletes your local guest prayers, bookmarks, or Tasbih data.',
    syncNowBtn: 'Sync Now',
    mergeTitle: 'Link Local Guest Data to Account?',
    mergeBody:
      'You have local prayer logs, bookmarks, or Tasbih progress from Guest mode. Merge them safely into your account without losing either side?',
    mergeConfirmBtn: 'Merge Guest Data Safely',
    mergeSkipBtn: 'Use Cloud Only',
    appearanceTitle: 'Visual Atmosphere',
    darkMode: 'Futuristic Dark',
    lightMode: 'Serene Light',
    languageTitle: 'Interface Language',
    offlineDataTitle: 'Offline Storage & Data',
    cachedSurahsCount: 'Cached Surahs',
    cachedAudioCount: 'Audio Surahs',
    savedBookmarks: 'Bookmarks',
    savedFavorites: 'Favorites',
    salahDaysLogged: 'Salah Days',
    lifetimeTasbih: 'Total Dhikr',
  },
  widget: {
    title: 'Mobile Prayer Widget',
    subtitle: 'Futuristic live Salah countdown & home-screen widget synced with your exact prayer schedule',
    nextPrayerLabel: 'Next Prayer',
    scheduledTimeLabel: 'Prayer Time',
    timeRemainingLabel: 'Elapsed Interval',
    openWidgetStudio: 'Mobile Widget',
    launchWidgetMode: 'Open Standalone Widget View',
    exitWidgetMode: 'Open Full Noor AI',
    installAppShortcut: 'Install App & Pin Widget',
    installedShortcutActive: 'PWA Installed · Widget Ready',
    copyWidgetLink: 'Copy Widget URL',
    linkCopied: 'Widget URL copied',
    saveWallpaperCard: 'Save Widget Snapshot',
    customizeLocation: 'Prayer Settings',
    sizeCompact: 'Compact 2×2',
    sizeMedium: 'Wide 4×2',
    sizeExpanded: 'Full HUD 4×4',
    mobilePreviewLabel: 'Mobile Home Screen Preview',
    androidStepsTitle: 'Android Home Screen (Chrome / Edge)',
    iosStepsTitle: 'iPhone & iPad Home Screen (Safari)',
    desktopStepsTitle: 'Desktop Dock / Floating Window',
  },
};

const BN: TranslationBundle = {
  appName: 'নূর এআই',
  tagline: 'অফলাইন-প্রথম ইসলামিক সঙ্গী ও বিশুদ্ধ জ্ঞান',
  nav: {
    home: 'হোম',
    quran: 'কুরআন',
    assistant: 'এআই স্কলার',
    tools: 'টুলস',
    profile: 'প্রোফাইল',
    openSettings: 'সেটিংস ও অ্যাকাউন্ট',
  },
  status: {
    online: 'অনলাইন',
    offline: 'অফলাইন',
    offlineLocalActive: 'অফলাইন মোড চালু · নামাজ, কুরআন ও মূল ফিচার অফলাইনে কাজ করছে',
    syncing: 'সিঙ্ক হচ্ছে',
    synced: 'সিঙ্ক সম্পন্ন',
    guestMode: 'গেস্ট মোড',
    signedIn: 'সংযুক্ত অ্যাকাউন্ট',
    updateReady: 'নতুন আপডেট প্রস্তুত',
    reloadNow: 'রিফ্রেশ',
  },
  home: {
    heroEyebrow: 'নামাজের সময়সূচি · অফলাইন সঠিক গণনা',
    nextPrayer: 'পরবর্তী ওয়াক্ত',
    sunrise: 'সূর্যোদয়',
    salahTimetable: 'আজকের নামাজের সময়সূচি',
    currentLocation: 'অবস্থান',
    changeLocation: 'পরিবর্তন',
    prayerTrackerToday: 'আজকের ফরজ নামাজ',
    continueQuran: 'কুরআন পড়া চালিয়ে যান',
    openQuran: 'কুরআন খুলুন',
    askAiQuick: 'এআই প্রশ্নোত্তর',
    askAiTitle: 'দ্রুত ইসলামিক জিজ্ঞাসা',
    askAiPlaceholder: 'কুরআন, হাদিস, নামাজ বা যাকাত সম্পর্কে জিজ্ঞাসা করুন...',
    askAiButton: 'জিজ্ঞাসা করুন',
    dailyTools: 'দৈনন্দিন ইসলামিক মডিউল',
    qiblaLabel: 'কিবলা',
    tasbihLabel: 'তাসবিহ',
    duaLabel: 'দোয়া',
    hadithLabel: 'হাদিস',
    zakatLabel: 'যাকাত',
    calendarLabel: 'হিজরি ও চাঁদ',
    quranReflection: 'আজকের কুরআন বাণী',
    hadithReflection: 'সহীহ হাদিস থেকে শিক্ষা',
    hoursShort: 'ঘ',
    minutesShort: 'মি',
    secondsShort: 'সে',
    salahDone: 'সম্পন্ন',
  },
  quran: {
    title: 'আল-কুরআনুল কারীম',
    searchPlaceholder: 'সূরার নাম, নম্বর বা অর্থ দিয়ে খুঁজুন...',
    surahsTab: 'সকল ১১৪টি সূরা',
    offlineReady: 'অফলাইনে সংরক্ষিত',
    saveOffline: 'অফলাইনে রাখুন',
    savingOffline: 'সংরক্ষণ হচ্ছে...',
    audioCached: 'অডিও অফলাইন',
    downloadAudio: 'অডিও ডাউনলোড',
    downloadingAudio: 'অডিও নামছে',
    settingsBtn: 'পাঠের স্তর',
    bengaliPronunciation: 'বাংলা উচ্চারণ',
    englishTranslit: 'ইংরেজি ট্রান্সলিটারেশন',
    missingBnNoticeShort: 'এই সূরার যাচাইকৃত বাংলা উচ্চারণ এখনো সংযুক্ত নয়',
    enableEnglishTranslitBtn: 'ইংরেজি উচ্চারণ চালু করুন',
    continueReading: 'এখান থেকে শুরু',
    playSurah: 'সূরা তেলাওয়াত শুনুন',
    pauseAudio: 'বিরতি দিন',
    offlineSurahUnavailable:
      'অফলাইনে পড়ার জন্য একবার ইন্টারনেটে যুক্ত হয়ে সূরাটি সংরক্ষণ করুন, অথবা পূর্ব-সংরক্ষিত সূরা পড়ুন।',
  },
  assistant: {
    title: 'ইসলামিক এআই সহায়ক',
    subtitle: 'বিশুদ্ধ কুরআন, সহীহ হাদিস ও নির্ভরযোগ্য উৎসের আলোকে উত্তর',
    offlineBannerTitle: 'এআই সহায়কের জন্য ইন্টারনেট প্রয়োজন',
    offlineBannerBody:
      'আপনি এখন অফলাইনে আছেন। আগের চ্যাট পড়া যাবে, এবং নামাজের সময়, কিবলা, তাসবিহ, সংরক্ষিত কুরআন, দোয়া ও হাদিস সম্পূর্ণ অফলাইনে চালু রয়েছে।',
    sendPlaceholder: 'কুরআন ও হাদিসের রেফারেন্সসহ ইসলামিক প্রশ্ন লিখুন...',
    sendButton: 'পাঠান',
    newChat: 'নতুন চ্যাট',
    conversations: 'কথোপকথন',
    retryLast: 'আবার চেষ্টা',
    crashFallbackTitle: 'সহায়ক স্ক্রিন পুনরুদ্ধার হয়েছে',
    crashFallbackBody:
      'চ্যাট প্রদর্শনে একটি সাময়িক ত্রুটি হয়েছিল। আপনার সকল সংরক্ষিত তথ্য নিরাপদ রয়েছে।',
    resetView: 'সহায়ক রিলোড',
  },
  qibla: {
    title: 'ডাইনামিক কিবলা কম্পাস',
    subtitle: 'মক্কার মসজিদুল হারাম অভিমুখী অফলাইন সঠিক দিকনির্দেশনা',
    bearingFromNorth: 'উত্তর দিক থেকে কিবলার কোণ',
    facingQibla: 'সঠিক কিবলা মুখে',
    turnRight: 'ডান দিকে ঘুরুন',
    turnLeft: 'বাম দিকে ঘুরুন',
    alignHint: 'ফোনটি সমতলে ধরে ধীরে ধীরে সায়ান কাবার দিকের সাথে মেলান',
    enableCompass: 'লাইভ কম্পাস সেন্সর চালু করুন',
    liveCompassActive: 'লাইভ সেন্সর সক্রিয়',
    sensorUnavailable:
      'এই ডিভাইস বা ব্রাউজারে কম্পাস সেন্সর পাওয়া যায়নি। নিচের ডিগ্রি নির্দেশক বা ম্যানুয়াল ডায়াল ব্যবহার করুন।',
    manualDialLabel: 'ম্যানুয়াল দিক নির্দেশক',
    kaabaDirection: 'পবিত্র কাবা শরীফের দিক',
    recalibrateHint: 'কম্পাস নড়ে গেলে ফোনটি ৮-আকৃতিতে ঘুরিয়ে ক্যালিব্রেট করুন',
  },
  tasbih: {
    title: 'ডিজিটাল তাসবিহ',
    subtitle: 'আধুনিক ত্রিমাত্রিক জিকির কাউন্টার · ১০০% অফলাইন',
    tapToCount: 'গুনতে বৃত্তে স্পর্শ করুন',
    cycleComplete: 'লক্ষ্য পূর্ণ হয়েছে · আলহামদুলিল্লাহ',
    targetLabel: 'লক্ষ্য',
    lifetimeLabel: 'সর্বমোট',
    sessionsLabel: 'সেশন',
    undo: 'পিছনে',
    reset: 'রিসেট',
    saveSession: 'সংরক্ষণ',
    newCustom: 'নতুন জিকির',
    recentSessions: 'সাম্প্রতিক জিকির সেশন',
    soundOn: 'শব্দ চালু',
    soundOff: 'নিঃশব্দ',
  },
  profile: {
    title: 'প্রোফাইল ও অফলাইন কেন্দ্র',
    subtitle: 'অ্যাপ ইনস্টল, অফলাইন স্টোরেজ ও ঐচ্ছিক ক্লাউড অ্যাকাউন্ট',
    installTitle: 'নূর এআই অ্যাপ ইনস্টল করুন',
    installSubtitle: 'অ্যান্ড্রয়েড, ডেস্কটপ বা আইফোনে দ্রুত অফলাইন ব্যবহারের জন্য যুক্ত করুন।',
    installButton: 'অ্যাপ ইনস্টল করুন',
    installedBadge: 'ইনস্টল করা আছে',
    iosInstallTitle: 'আইফোন / আইপ্যাডে ইনস্টল নির্দেশিকা',
    iosInstallStep1: '১. Safari ব্রাউজারের নিচে Share আইকনে ট্যাপ করুন।',
    iosInstallStep2: '২. নিচে স্ক্রল করে "Add to Home Screen" নির্বাচন করুন।',
    manualInstallHint:
      'ব্রাউজারের মেনু থেকে "Install App" অথবা "Add to Home Screen" নির্বাচন করুন।',
    accountTitle: 'ঐচ্ছিক অ্যাকাউন্ট ও ক্লাউড সিঙ্ক',
    guestBadge: 'গেস্ট মোড সক্রিয়',
    guestDescription:
      'নূর এআই ব্যবহার করতে অ্যাকাউন্ট বাধ্যতামূলক নয়। আপনার নামাজ, বুকমার্ক ও তাসবিহ তথ্য ডিভাইসেই নিরাপদ থাকে।',
    loginTab: 'লগইন',
    registerTab: 'নতুন অ্যাকাউন্ট',
    continueGoogle: 'Google দিয়ে চালিয়ে যান',
    emailLabel: 'ইমেইল ঠিকানা',
    nameLabel: 'পূর্ণ নাম',
    passwordLabel: 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)',
    signInBtn: 'সাইন ইন',
    createAccountBtn: 'অ্যাকাউন্ট তৈরি করুন',
    logoutBtn: 'সাইন আউট (লোকাল ডেটা রাখুন)',
    logoutNote: 'সাইন আউট করলে আপনার লোকাল গেস্ট তথ্য মুছে যাবে না।',
    syncNowBtn: 'এখনই সিঙ্ক করুন',
    mergeTitle: 'গেস্ট তথ্য অ্যাকাউন্টে যুক্ত করবেন?',
    mergeBody:
      'আপনার ডিভাইসে গেস্ট মোডের নামাজ, বুকমার্ক বা তাসবিহ রেকর্ড রয়েছে। সেগুলো হারানো ছাড়াই অ্যাকাউন্টে যুক্ত করতে চান?',
    mergeConfirmBtn: 'নিরাপদে যুক্ত করুন',
    mergeSkipBtn: 'শুধু ক্লাউড রাখুন',
    appearanceTitle: 'থিম নির্বাচন',
    darkMode: 'ফিউচারিস্টিক ডার্ক',
    lightMode: 'স্নিগ্ধ লাইট',
    languageTitle: 'অ্যাপের ভাষা',
    offlineDataTitle: 'অফলাইন ডেটা ও সংরক্ষণ',
    cachedSurahsCount: 'অফলাইন সূরা',
    cachedAudioCount: 'অডিও সংরক্ষিত',
    savedBookmarks: 'বুকমার্ক',
    savedFavorites: 'পছন্দসমূহ',
    salahDaysLogged: 'নামাজের দিন',
    lifetimeTasbih: 'মোট তাসবিহ',
  },
  widget: {
    title: 'মোবাইল নামাজ উইজেট',
    subtitle: 'আপনার সঠিক নামাজের সময়সূচির সাথে যুক্ত লাইভ কাউন্টডাউন ও হোম-স্ক্রিন উইজেট',
    nextPrayerLabel: 'পরবর্তী ওয়াক্ত',
    scheduledTimeLabel: 'ওয়াক্তের সময়',
    timeRemainingLabel: 'অতিবাহিত সময়',
    openWidgetStudio: 'মোবাইল উইজেট',
    launchWidgetMode: 'উইজেট ভিউ খুলুন',
    exitWidgetMode: 'পূর্ণ নূর এআই খুলুন',
    installAppShortcut: 'অ্যাপ ও উইজেট ইনস্টল',
    installedShortcutActive: 'অ্যাপ ইনস্টল সম্পন্ন',
    copyWidgetLink: 'উইজেট লিংক কপি',
    linkCopied: 'উইজেট লিংক কপি হয়েছে',
    saveWallpaperCard: 'উইজেট কার্ড সংরক্ষণ',
    customizeLocation: 'লোকেশন ও পদ্ধতি',
    sizeCompact: 'ছোট ২×২',
    sizeMedium: 'প্রশস্ত ৪×২',
    sizeExpanded: 'পূর্ণ ৪×৪',
    mobilePreviewLabel: 'মোবাইল হোম স্ক্রিন প্রিভিউ',
    androidStepsTitle: 'অ্যান্ড্রয়েড হোম স্ক্রিন (Chrome / Edge)',
    iosStepsTitle: 'আইফোন ও আইপ্যাড (Safari)',
    desktopStepsTitle: 'ডেস্কটপ ও ফ্লোটিং উইন্ডো',
  },
};

const AR: TranslationBundle = {
  appName: 'نور AI',
  tagline: 'رفيقك الإسلامي المتطور دون إنترنت',
  nav: {
    home: 'الرئيسية',
    quran: 'القرآن',
    assistant: 'المساعد',
    tools: 'الأدوات',
    profile: 'الحساب',
    openSettings: 'الإعدادات والحساب',
  },
  status: {
    online: 'متصل',
    offline: 'غير متصل',
    offlineLocalActive: 'الوضع دون إنترنت مفعل · المواقيت والقرآن والأدوات تعمل محلياً',
    syncing: 'جاري المزامنة',
    synced: 'تمت المزامنة',
    guestMode: 'وضع الضيف',
    signedIn: 'حساب متزامن',
    updateReady: 'يتوفر تحديث جديد',
    reloadNow: 'تحديث',
  },
  home: {
    heroEyebrow: 'مصفوفة المواقيت · حساب محلي دقيق',
    nextPrayer: 'الصلاة القادمة',
    sunrise: 'الشروق',
    salahTimetable: 'مواقيت الصلاة اليوم',
    currentLocation: 'الموقع',
    changeLocation: 'تعديل',
    prayerTrackerToday: 'صلوات اليوم المفروضة',
    continueQuran: 'متابعة القراءة',
    openQuran: 'فتح المصحف',
    askAiQuick: 'اسأل المساعد',
    askAiTitle: 'سؤال إسلامي سريع',
    askAiPlaceholder: 'اسأل عن القرآن أو الحديث أو الصلاة أو الزكاة...',
    askAiButton: 'اسأل نور AI',
    dailyTools: 'الخدمات الإسلامية',
    qiblaLabel: 'القبلة',
    tasbihLabel: 'التسبيح',
    duaLabel: 'الأدعية',
    hadithLabel: 'الحديث',
    zakatLabel: 'الزكاة',
    calendarLabel: 'التقويم والقمر',
    quranReflection: 'تدبر آية موثقة',
    hadithReflection: 'حديث نبوي صحيح',
    hoursShort: 'س',
    minutesShort: 'د',
    secondsShort: 'ث',
    salahDone: 'مكتملة',
  },
  quran: {
    title: 'القرآن الكريم',
    searchPlaceholder: 'ابحث باسم السورة أو رقمها...',
    surahsTab: 'جميع السور (١١٤)',
    offlineReady: 'متاح دون إنترنت',
    saveOffline: 'حفظ دون إنترنت',
    savingOffline: 'جاري الحفظ...',
    audioCached: 'الصوت محفوظ',
    downloadAudio: 'حفظ التلاوة',
    downloadingAudio: 'جاري التحميل',
    settingsBtn: 'خيارات العرض',
    bengaliPronunciation: 'النطق البنغالي الموثق',
    englishTranslit: 'النطق الإنجليزي',
    missingBnNoticeShort: 'النطق البنغالي الموثق غير متاح لهذه السورة حالياً',
    enableEnglishTranslitBtn: 'تفعيل النطق الإنجليزي',
    continueReading: 'المتابعة من هنا',
    playSurah: 'استماع للسورة',
    pauseAudio: 'إيقاف مؤقت',
    offlineSurahUnavailable:
      'اتصل بالإنترنت مرة واحدة لحفظ هذه السورة للقراءة دون اتصال، أو اقرأ السور المحفوظة مسبقاً.',
  },
  assistant: {
    title: 'المساعد الإسلامي الذكي',
    subtitle: 'إجابات موثقة من القرآن الكريم والسنة النبوية الصحيحة',
    offlineBannerTitle: 'المساعد الذكي يتطلب اتصالاً بالإنترنت',
    offlineBannerBody:
      'أنت غير متصل بالإنترنت حالياً. تبقى محادثاتك السابقة متاحة للقراءة، وتعمل المواقيت والقبلة والتسبيح والقرآن المحفوظ دون إنترنت بالكامل.',
    sendPlaceholder: 'اكتب سؤالك الشرعي مع توثيق المصادر...',
    sendButton: 'إرسال',
    newChat: 'محادثة جديدة',
    conversations: 'المحادثات',
    retryLast: 'إعادة المحاولة',
    crashFallbackTitle: 'تمت استعادة شاشة المساعد',
    crashFallbackBody:
      'حدث خطأ مؤقت في عرض المحادثة. جميع بياناتك المحفوظة وبقية التطبيق بأمان.',
    resetView: 'إعادة تحميل المساعد',
  },
  qibla: {
    title: 'بوصلة القبلة التفاعلية',
    subtitle: 'حساب دقيق لاتجاه الكعبة المشرفة دون الحاجة للإنترنت',
    bearingFromNorth: 'زاوية القبلة من الشمال الحقيقي',
    facingQibla: 'أنت متجه نحو القبلة',
    turnRight: 'أدر لليمين',
    turnLeft: 'أدر لليسار',
    alignHint: 'أمسك الهاتف أفقياً ووجّه السهم نحو أيقونة الكعبة',
    enableCompass: 'تفعيل مستشعر البوصلة',
    liveCompassActive: 'المستشعر المباشر نشط',
    sensorUnavailable:
      'مستشعر البوصلة غير متاح في هذا المتصفح. يمكنك استخدام الزاوية الحقيقية أو القرص اليدوي.',
    manualDialLabel: 'التوجيه اليدوي للتجربة',
    kaabaDirection: 'اتجاه الكعبة المشرفة',
    recalibrateHint: 'حرّك الهاتف بشكل رقم 8 إذا انحرفت القراءة',
  },
  tasbih: {
    title: 'المسبحة الرقمية',
    subtitle: 'عداد ذكر تفاعلي ثلاثي الأبعاد · يعمل دون إنترنت ١٠٠٪',
    tapToCount: 'اضغط على الدائرة للتسبيح',
    cycleComplete: 'اكتمل الهدف · الحمد لله',
    targetLabel: 'الهدف',
    lifetimeLabel: 'الإجمالي',
    sessionsLabel: 'الجلسات',
    undo: 'تراجع',
    reset: 'تصفير',
    saveSession: 'حفظ الجلسة',
    newCustom: 'ذكر جديد',
    recentSessions: 'الجلسات الأخيرة',
    soundOn: 'الصوت مفعل',
    soundOff: 'صامت',
  },
  profile: {
    title: 'الملف الشخصي والنظام',
    subtitle: 'إدارة الوضع دون إنترنت وتثبيت التطبيق والحساب الاختياري',
    installTitle: 'تثبيت تطبيق نور AI',
    installSubtitle: 'ثبّت التطبيق على هاتفك أو حاسوبك لتشغيله فوراً دون إنترنت.',
    installButton: 'تثبيت نور AI',
    installedBadge: 'التطبيق مثبت',
    iosInstallTitle: 'التثبيت على آيفون / آيباد (Safari)',
    iosInstallStep1: '١. اضغط على أيقونة المشاركة أسفل متصفح Safari.',
    iosInstallStep2: '٢. اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).',
    manualInstallHint:
      'استخدم قائمة المتصفح واختر "تثبيت التطبيق" أو "إضافة للشاشة الرئيسية".',
    accountTitle: 'الحساب الاختياري والمزامنة السحابية',
    guestBadge: 'وضع الضيف نشط',
    guestDescription:
      'لا يلزم تسجيل الدخول لاستخدام نور AI. جميع بياناتك محفوظة محلياً بأمان.',
    loginTab: 'تسجيل الدخول',
    registerTab: 'حساب جديد',
    continueGoogle: 'المتابعة عبر Google',
    emailLabel: 'البريد الإلكتروني',
    nameLabel: 'الاسم الكامل',
    passwordLabel: 'كلمة المرور (٨ أحرف على الأقل)',
    signInBtn: 'دخول',
    createAccountBtn: 'إنشاء حساب',
    logoutBtn: 'تسجيل الخروج (مع حفظ بياناتي المحلية)',
    logoutNote: 'تسجيل الخروج لا يحذف بيانات الضيف المحلية أبداً.',
    syncNowBtn: 'مزامنة الآن',
    mergeTitle: 'دمج بيانات الضيف المحلية مع حسابك؟',
    mergeBody:
      'لديك سجلات صلاة أو إشارات مرجعية أو تسبيح في وضع الضيف. هل تريد دمجها بأمان في حسابك دون فقدان أي بيانات؟',
    mergeConfirmBtn: 'دمج البيانات بأمان',
    mergeSkipBtn: 'استخدام السحابة فقط',
    appearanceTitle: 'المظهر',
    darkMode: 'الوضع الداكن المستقبلي',
    lightMode: 'الوضع النهاري الهادئ',
    languageTitle: 'لغة الواجهة',
    offlineDataTitle: 'التخزين دون إنترنت',
    cachedSurahsCount: 'السور المحفوظة',
    cachedAudioCount: 'تلاوات محفوظة',
    savedBookmarks: 'الإشارات المرجعية',
    savedFavorites: 'المفضلة',
    salahDaysLogged: 'أيام الصلاة',
    lifetimeTasbih: 'مجموع الأذكار',
  },
  widget: {
    title: 'ودجت الصلاة للموبايل',
    subtitle: 'عدّاد مباشر لمواقيت الصلاة بتصميم إسلامي مستقبلي للشاشة الرئيسية',
    nextPrayerLabel: 'الصلاة القادمة',
    scheduledTimeLabel: 'وقت الصلاة',
    timeRemainingLabel: 'تقدم الفترة',
    openWidgetStudio: 'ودجت الموبايل',
    launchWidgetMode: 'فتح وضع الودجت المستقل',
    exitWidgetMode: 'فتح تطبيق نور الكامل',
    installAppShortcut: 'تثبيت التطبيق والودجت',
    installedShortcutActive: 'التطبيق مثبت وجاهز',
    copyWidgetLink: 'نسخ رابط الودجت',
    linkCopied: 'تم نسخ رابط الودجت',
    saveWallpaperCard: 'حفظ بطاقة الودجت',
    customizeLocation: 'إعدادات المواقيت',
    sizeCompact: 'مصغّر ٢×٢',
    sizeMedium: 'عريض ٤×٢',
    sizeExpanded: 'كامل ٤×٤',
    mobilePreviewLabel: 'معاينة شاشة الهاتف الرئيسية',
    androidStepsTitle: 'شاشة أندرويد الرئيسية (Chrome / Edge)',
    iosStepsTitle: 'آيفون وآيباد (Safari)',
    desktopStepsTitle: 'سطح المكتب والنافذة العائمة',
  },
};

const DICTIONARY: Record<AppLanguage, TranslationBundle> = {
  en: EN,
  bn: BN,
  ar: AR,
};

export function getTranslations(lang: AppLanguage): TranslationBundle {
  return DICTIONARY[lang] ?? EN;
}
