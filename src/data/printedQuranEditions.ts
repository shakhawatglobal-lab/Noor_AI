export type PrintedQuranAvailability = 'downloadable' | 'source_required';

export interface PrintedQuranEdition {
  id: string;
  order: number;
  titleEnglish: string;
  titleBengali: string;
  titleArabic: string;
  subtitleEnglish: string;
  subtitleBengali: string;
  publisher: string;
  scriptStyle: 'Indo-Pak / Nurani' | 'Madani / Uthmani' | '15-Line Hafizi' | 'Color Tajweed';
  availability: PrintedQuranAvailability;
  availabilityReason?: string;
  availabilityReasonBn?: string;
  licenseLabel: string;
  licenseUrl?: string;
  archiveDetailsUrl?: string;
  /** Official verified PDF upstream URL — proxied read-only by allowlisted /api/printed-quran/file/:id */
  verifiedPdfUrl?: string;
  /** Centrally hosted verified static PDF path inside public/ (served via resolvePublicAsset) */
  localPublicAsset?: string;
  /** Expected file size in bytes from verified server headers */
  expectedSizeBytes?: number;
  /** Relative cover asset path (copied to dist/src/assets during build) */
  coverAsset?: string;
  allowLocalImport?: boolean;
}

export const PRINTED_QURAN_EDITIONS: PrintedQuranEdition[] = [
  {
    id: 'nurani-quran',
    order: 1,
    titleEnglish: 'Nurani Quran (Kolkata Script)',
    titleBengali: 'নূরানী কোরআন শরীফ (কলকাতার ফন্ট)',
    titleArabic: 'القرآن النوراني',
    subtitleEnglish: 'Traditional 13-line South Asian Nurani / Kolkata script with Waqf guide',
    subtitleBengali: 'কলকাতার ফন্ট ও ওয়াকফ-ইবতিদা নির্দেশিকাসহ সম্পূর্ণ নূরানী কোরআন শরীফ',
    publisher: 'QuranerAlo.com · Kolkata / Nurani Print Scan',
    scriptStyle: 'Indo-Pak / Nurani',
    availability: 'downloadable',
    licenseLabel: 'Free Non-Commercial Distribution (Unaltered · Source: QuranerAlo.com)',
    licenseUrl: 'https://quraneralo.com/nurani-quran/',
    archiveDetailsUrl: 'https://quraneralo.com/nurani-quran/',
    verifiedPdfUrl: 'https://server1.quraneralo.net/book/Nurani_Quran_LQ_QA.pdf',
    localPublicAsset: 'assets/aistudio/Nurani_Quran_LQ_QA_9b9d23d4.pdf',
    expectedSizeBytes: 14102722,
    coverAsset: 'src/assets/covers/nurani_quran.jpg',
    allowLocalImport: false,
  },
  {
    id: 'hafizi-emdadia',
    order: 2,
    titleEnglish: 'Hafizi Quran (Emdadia Library)',
    titleBengali: 'হাফেজী কুরআন (এমদাদিয়া লাইব্রেরি)',
    titleArabic: 'القرآن الحافظي',
    subtitleEnglish: 'Classic 15-line Dhaka Hafizi memorization layout',
    subtitleBengali: '১৫ লাইনের হাফেজী ছাপা ও প্রতি পৃষ্ঠায় আয়াত সমাপ্তি',
    publisher: 'Emdadia Library · Chawkbazar, Dhaka',
    scriptStyle: '15-Line Hafizi',
    availability: 'source_required',
    availabilityReason:
      'Source Required / Coming Soon — No official free/open-licensed Emdadia Library Hafizi PDF exists online. Unverified mirror scrapes are never included.',
    availabilityReasonBn:
      'উৎস প্রয়োজন / শীঘ্রই আসছে — এমদাদিয়া হাফেজী কুরআনের অনুমোদিত মুক্ত পিডিএফ অনলাইনে নেই। আপনার নিজের সংরক্ষিত বৈধ PDF ফাইল ইমপোর্ট করে অফলাইনে পড়তে পারেন।',
    licenseLabel: 'Rights Reserved by Publisher · Optional Local Legal PDF Import',
    allowLocalImport: true,
  },
  {
    id: 'color-tajweed',
    order: 3,
    titleEnglish: 'Color Tajweed Quran',
    titleBengali: 'রঙিন তাজউইদ কুরআন',
    titleArabic: 'مصحف التجويد الملون',
    subtitleEnglish: 'Color-coded Tajweed pronunciation rules with clean archival scan',
    subtitleBengali: 'গুন্নাহ, মাদ্দ ও ইদগামের রঙিন তাজউইদ নিয়মসহ সম্পূর্ণ মুসহাফ',
    publisher: 'Darul Tahqiq · Archival Color Tajweed Edition',
    scriptStyle: 'Color Tajweed',
    availability: 'downloadable',
    licenseLabel: 'Open Archival Distribution (Internet Archive)',
    archiveDetailsUrl: 'https://archive.org/details/QuranWithColourCodedTajweed_201303',
    verifiedPdfUrl:
      'https://archive.org/download/QuranWithColourCodedTajweed_201303/Quran%20with%20colour%20coded%20tajweed.pdf',
    expectedSizeBytes: 201703186,
    coverAsset: 'src/assets/covers/color_tajweed.jpg',
    allowLocalImport: true,
  },
  {
    id: 'hafizi-saudi',
    order: 4,
    titleEnglish: 'Hafizi Quran (Saudi Print)',
    titleBengali: 'হাফেজী কুরআন (সৌদি প্রিন্ট)',
    titleArabic: 'مصحف الحفظ ١٥ سطراً',
    subtitleEnglish: '15-line Madinah Hifz layout ending cleanly on each page',
    subtitleBengali: '১৫ লাইনের সৌদি মদিনা ছাপা — হিফজ ও তেলাওয়াতের জন্য উপযোগী',
    publisher: 'Al-Madinah 15-Line Mushaf Print',
    scriptStyle: '15-Line Hafizi',
    availability: 'downloadable',
    licenseLabel: 'Open Archival Edition (Internet Archive)',
    archiveDetailsUrl: 'https://archive.org/details/al-madina-quraan-15-lines',
    verifiedPdfUrl:
      'https://archive.org/download/al-madina-quraan-15-lines/Al-madinaQuraan%20-%2015%20Lines.pdf',
    expectedSizeBytes: 90961942,
    coverAsset: 'src/assets/covers/hafizi_saudi.jpg',
    allowLocalImport: true,
  },
  {
    id: 'mushaf-madinah',
    order: 5,
    titleEnglish: 'Mushaf Madinah',
    titleBengali: 'মুসহাফে মদিনা (কিং ফাহাদ কমপ্লেক্স)',
    titleArabic: 'مصحف المدينة النبوية',
    subtitleEnglish: 'King Fahd Glorious Quran Printing Complex official Mushaf',
    subtitleBengali: 'বাদশাহ ফাহাদ কুরআন প্রিন্টিং কমপ্লেক্সের আসল উসমানী মুসহাফ',
    publisher: 'King Fahd Glorious Quran Printing Complex',
    scriptStyle: 'Madani / Uthmani',
    availability: 'downloadable',
    licenseLabel: 'Authorized Free Digital Mushaf Distribution',
    archiveDetailsUrl: 'https://archive.org/details/quran-madinah',
    verifiedPdfUrl: 'https://archive.org/download/quran-madinah/quran-madina.pdf',
    expectedSizeBytes: 82565507,
    coverAsset: 'src/assets/covers/mushaf_madinah.jpg',
    allowLocalImport: true,
  },
  {
    id: 'color-tajweed-hafizi',
    order: 6,
    titleEnglish: 'Color Tajweed Hafizi Quran',
    titleBengali: 'রঙিন তাজউইদ হাফেজী কুরআন (১৫ লাইন)',
    titleArabic: 'القرآن التجويدي ١٥ سطراً',
    subtitleEnglish: '15-line South Asian Indo-Pak script with color-coded Tajweed',
    subtitleBengali: '১৫ লাইনের ইন্দো-পাক হাফেজী ও রঙিন তাজউইদ সংযুক্ত সংস্করণ',
    publisher: 'Maktaba Yasin · 15-Line Tajweedi Print',
    scriptStyle: 'Color Tajweed',
    availability: 'downloadable',
    licenseLabel: 'Creative Commons BY-NC-ND 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-nd/3.0/',
    archiveDetailsUrl: 'https://archive.org/details/AlQuran15LinesTajweedi',
    verifiedPdfUrl:
      'https://archive.org/download/AlQuran15LinesTajweedi/AlQuran15LinesTajwedi.pdf',
    expectedSizeBytes: 178568940,
    coverAsset: 'src/assets/covers/color_tajweed_hafizi.jpg',
    allowLocalImport: true,
  },
];

export const PRINTED_QURAN_PROXY_ALLOWLIST: Record<string, string> = Object.fromEntries(
  PRINTED_QURAN_EDITIONS.filter(
    (ed): ed is PrintedQuranEdition & { verifiedPdfUrl: string } =>
      ed.availability === 'downloadable' && Boolean(ed.verifiedPdfUrl)
  ).map((ed) => [ed.id, ed.verifiedPdfUrl])
);

export function getPrintedQuranEditionById(id: string): PrintedQuranEdition | undefined {
  return PRINTED_QURAN_EDITIONS.find((ed) => ed.id === id);
}
