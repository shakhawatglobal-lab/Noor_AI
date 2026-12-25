export interface SurahVirtueEntry {
  hasSpecificAuthenticVirtue: boolean;
  summaryEn: string;
  summaryBn: string;
  summaryAr?: string;
  reference?: string;
}

/**
 * Authentic virtues (Fazilat / ফজিলত) and concise thematic context for all 114 Surahs.
 *
 * Strict sourcing policy:
 * - Only Surahs with established virtues in Sahih/authenticated Hadith collections
 *   (or directly stated in the Quran itself) are marked `hasSpecificAuthenticVirtue: true`.
 * - Weak or fabricated narrations commonly circulated online (for example, unauthenticated
 *   claims about Surah Ya-Sin, Surah Al-Waqi'ah, Surah Ad-Dukhan, or Surah Ar-Rahman)
 *   are intentionally excluded. Where no specific authentic virtue is established,
 *   the entry states that clearly and provides brief thematic context only.
 */
export const SURAH_VIRTUES: Record<number, SurahVirtueEntry> = {
  1: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The greatest Surah in the Quran and an essential pillar of every unit of Salah. It is also authentically used as a Ruqyah (supplication for healing).',
    summaryBn:
      'কুরআনের সর্বশ্রেষ্ঠ সূরা এবং প্রতি রাকাত সালাতের অপরিহার্য অংশ। এটি আরোগ্যের জন্য রুকইয়াহ (দোয়া) হিসেবেও সহীহ হাদিসে প্রমাণিত।',
    summaryAr: 'أعظم سورة في القرآن، وركن في كل ركعة من الصلاة، وتُقرأ رقيةً للاستشفاء بإذن الله.',
    reference: 'Sahih al-Bukhari 4474, 5006, 5007; Sahih Muslim 395',
  },
  2: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Reciting it protects a home from Shaytan. It contains Ayat al-Kursi (2:255), the greatest verse in the Quran, and its final two verses (2:285–286) suffice the one who recites them at night.',
    summaryBn:
      'ঘরে এ সূরা তিলাওয়াত করলে শয়তান দূরে থাকে। এতে রয়েছে কুরআনের সর্বশ্রেষ্ঠ আয়াত ‘আয়াতুল কুরসি’ (২:২৫৫) এবং শেষ দুটি আয়াত (২:২৮৫–২৮৬), যা রাতে পাঠ করলে পাঠকারীর জন্য যথেষ্ট হয়।',
    summaryAr: 'تُنفّر الشيطان من البيت، وفيها آية الكرسي أعظم آية في القرآن، والآيتان الأخيرتان تكفيان من قرأهما ليلاً.',
    reference: 'Sahih Muslim 780, 804, 810; Sahih al-Bukhari 5009, 5010',
  },
  3: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Together with Surah Al-Baqarah (known as az-Zahrawayn, the two illuminating ones), it will come on the Day of Resurrection shading and pleading for those who regularly recited and lived by them.',
    summaryBn:
      'সূরা আল-বাকারাহ ও আলে ইমরানকে একত্রে ‘যাহরাওয়াইন’ (দুই উজ্জ্বল সূরা) বলা হয়। কিয়ামতের দিন এ দুটি সূরা পাঠকারী ও অনুসারীদের জন্য মেঘমালার মতো ছায়া হয়ে সুপারিশ করবে।',
    summaryAr: 'تأتي مع سورة البقرة (الزهراوين) يوم القيامة كغمامتين تحاجّان عن صاحبهما.',
    reference: 'Sahih Muslim 804',
  },
  4: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Establishes justice, family ethics, women’s rights, inheritance laws, and safeguarding the vulnerable and orphans.',
    summaryBn:
      'এ সূরায় ন্যায়বিচার, পারিবারিক নৈতিকতা, নারীর অধিকার, উত্তরাধিকারের বিধান এবং এতিম ও দুর্বলদের সুরক্ষার নির্দেশনা রয়েছে।',
  },
  5: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Focuses on fulfilling covenants, lawful and unlawful food, justice in testimony, and the completion of the religion.',
    summaryBn:
      'অঙ্গীকার পূরণ, হালাল-হারাম খাদ্য, সাক্ষ্যে ন্যায়পরায়ণতা এবং দ্বীনের পরিপূর্ণতার ঘোষণা এ সূরার মূল বিষয়বস্তু।',
  },
  6: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'A foundational Meccan Surah emphasizing pure monotheism (Tawhid), Allah’s sovereignty over creation, and the mission of the prophets.',
    summaryBn:
      'মক্কায় অবতীর্ণ এ মৌলিক সূরায় একত্ববাদ (তাওহীদ), সৃষ্টির ওপর আল্লাহর সার্বভৌমত্ব এবং নবী-রাসূলদের দাওয়াতের মূলনীতি তুলে ধরা হয়েছে।',
  },
  7: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Recounts the stories of earlier prophets to remind humanity of guidance, accountability, and the contrast between humility and arrogance.',
    summaryBn:
      'পূর্ববর্তী নবীদের ঘটনাপ্রবাহের মাধ্যমে হিদায়াত, জবাবদিহিতা এবং বিনয় ও অহংকারের পরিণতি স্মরণ করিয়ে দেয় এ সূরা।',
  },
  8: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Revealed around the Battle of Badr, teaching sincere trust in Allah, obedience to the Prophet ﷺ, unity, and ethical conduct in conflict.',
    summaryBn:
      'বদরের যুদ্ধের প্রেক্ষাপটে অবতীর্ণ এ সূরায় আল্লাহর ওপর তাওয়াক্কুল, রাসূল ﷺ-এর আনুগত্য, ঐক্য ও যুদ্ধকালীন নৈতিকতার শিক্ষা দেওয়া হয়েছে।',
  },
  9: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Addresses sincere repentance (Tawbah), steadfastness in faith, charity (Zakat), and distinguishing genuine devotion from hypocrisy.',
    summaryBn:
      'আন্তরিক তাওবা, ঈমানে অবিচলতা, যাকাত ও দান এবং প্রকৃত নিষ্ঠা ও মুনাফিকির পার্থক্য এ সূরার প্রধান আলোচ্য বিষয়।',
  },
  10: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reflects on revelation, Allah’s mercy, signs in the universe, and the story of Prophet Yunus’s people who turned back in repentance.',
    summaryBn:
      'ওহী, আল্লাহর রহমত, মহাবিশ্বের নিদর্শনাবলি এবং নবী ইউনুস (আ.)-এর জাতির তাওবা করে ফিরে আসার ঘটনা এ সূরায় বর্ণিত হয়েছে।',
  },
  11: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Calls to steadfastness on the straight path through accounts of Prophets Nuh, Hud, Salih, Ibrahim, Lut, Shuayb, and Musa.',
    summaryBn:
      'নূহ, হুদ, সালিহ, ইব্রাহীম, লূত, শুআইব ও মূসা (আ.)-এর ঘটনার মাধ্যমে সরল পথে অবিচল থাকার আহ্বান জানানো হয়েছে।',
  },
  12: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Presents the complete narrative of Prophet Yusuf (Joseph), highlighting patience, chastity, forgiveness, and Allah’s wise planning.',
    summaryBn:
      'নবী ইউসুফ (আ.)-এর পূর্ণাঙ্গ ঘটনায় ধৈর্য, পবিত্রতা, ক্ষমাশীলতা ও আল্লাহর প্রজ্ঞাময় পরিকল্পনার অনন্য শিক্ষা তুলে ধরা হয়েছে।',
  },
  13: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Connects signs in nature—thunder, rain, and growth—with the truth of revelation and tranquility of hearts in the remembrance of Allah.',
    summaryBn:
      'প্রকৃতির নিদর্শন, ওহীর সত্যতা এবং আল্লাহর স্মরণে (জিকিরে) অন্তরের প্রশান্তি লাভের কথা এ সূরায় বর্ণিত হয়েছে।',
  },
  14: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Illustrates gratitude versus ingratitude, the power of a good word, and Prophet Ibrahim’s heartfelt prayers for guidance and peace.',
    summaryBn:
      'কৃতজ্ঞতা বনাম অকৃতজ্ঞতা, উত্তম কথার মর্যাদা এবং হিদায়াত ও শান্তির জন্য নবী ইব্রাহীম (আ.)-এর আন্তরিক দোয়াগুলো এতে স্থান পেয়েছে।',
  },
  15: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Affirms Allah’s promise to preserve the Quran and encourages perseverance and glorification of Allah when facing hardship.',
    summaryBn:
      'কুরআন সংরক্ষণের ব্যাপারে আল্লাহর অঙ্গীকার, কঠিন সময়ে ধৈর্য ধারণ এবং আল্লাহর তাসবীহ ও প্রশংসার শিক্ষা দেয় এ সূরা।',
  },
  16: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Highlights countless blessings in creation—from bees and rain to intellect—calling for gratitude, justice, and wise invitation to faith.',
    summaryBn:
      'সৃষ্টির অগণিত নেয়ামত স্মরণ করিয়ে কৃতজ্ঞতা, ন্যায়বিচার এবং প্রজ্ঞা ও সদুপদেশের মাধ্যমে দ্বীনের দাওয়াত দেওয়ার নির্দেশ রয়েছে।',
  },
  17: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Aishah (RA) reported that the Prophet ﷺ would not sleep until he recited Surah Al-Isra (Bani Isra’il) and Surah Az-Zumar.',
    summaryBn:
      'আয়েশা (রা.) বর্ণনা করেন যে নবী করীম ﷺ সূরা আল-ইসরা (বনী ইসরাঈল) ও সূরা আয-যুমার তিলাওয়াত না করে ঘুমাতেন না।',
    reference: 'Jami’ at-Tirmidhi 2920 (graded Sahih)',
  },
  18: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Memorizing the first ten verses protects the believer from the trial of the Dajjal. Many scholars also recommend reciting it on Fridays based on authenticated companion/hadith reports.',
    summaryBn:
      'এ সূরার প্রথম দশ আয়াত মুখস্থ রাখলে দাজ্জালের ফিতনা থেকে সুরক্ষা পাওয়া যায়। বিশুদ্ধ সূত্রে বর্ণিত রেওয়ায়েতের ভিত্তিতে বহু আলেম জুমার দিন এ সূরা তিলাওয়াতকে মুস্তাহাব বলেছেন।',
    reference: 'Sahih Muslim 809; Al-Mustadrak al-Hakim 3392 (graded Sahih by some scholars)',
  },
  19: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Centers on Allah’s mercy through the stories of Zakariyya, Yahya, Maryam, Isa, and Ibrahim, emphasizing pure devotion without partners.',
    summaryBn:
      'যাকারিয়্যা, ইয়াহইয়া, মারইয়াম, ঈসা ও ইব্রাহীম (আ.)-এর ঘটনার মাধ্যমে আল্লাহর রহমত ও নির্ভেজাল তাওহীদের শিক্ষা তুলে ধরা হয়েছে।',
  },
  20: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Comforts the Prophet ﷺ, reminds humanity that the Quran brings mercy rather than distress, and details the mission of Prophet Musa.',
    summaryBn:
      'নবী ﷺ-কে সান্ত্বনা দিয়ে বলা হয়েছে যে কুরআন কষ্টের জন্য নয় বরং উপদেশের জন্য অবতীর্ণ; এতে নবী মূসা (আ.)-এর ঘটনা বিস্তৃতভাবে বর্ণিত।',
  },
  21: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Unites the stories of many prophets to affirm one shared message of monotheism, mercy, and accountability before the approaching Hour.',
    summaryBn:
      'বহু নবীর ঘটনার মাধ্যমে একক তাওহীদী দাওয়াত, আল্লাহর রহমত এবং আসন্ন কিয়ামতের জবাবদিহিতা স্মরণ করিয়ে দেয় এ সূরা।',
  },
  22: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Addresses the rites and spiritual purpose of Hajj, reverence for Allah’s sacred symbols, and steadfastness in worship and humility.',
    summaryBn:
      'হজের বিধান ও আধ্যাত্মিক উদ্দেশ্য, আল্লাহর নিদর্শনাবলির প্রতি সম্মান এবং ইবাদতে বিনয় ও অবিচলতার নির্দেশনা রয়েছে।',
  },
  23: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Opens with the defining traits of successful believers—humility in prayer, avoiding vain talk, charity, chastity, and keeping trusts.',
    summaryBn:
      'সফল মুমিনদের গুণাবলি—সালাতে বিনয়, অনর্থক কথা বর্জন, যাকাত প্রদান, পবিত্রতা ও আমানত রক্ষার মাধ্যমে এ সূরা শুরু হয়েছে।',
  },
  24: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Sets clear ethical laws for modesty, privacy, safeguarding honor against slander, and nurturing healthy Muslim homes.',
    summaryBn:
      'শালীনতা, গোপনীয়তা, অপবাদ থেকে সম্ভ্রম রক্ষা এবং সুস্থ-সুন্দর মুসলিম পরিবার গড়ার স্পষ্ট বিধান এ সূরায় বর্ণিত হয়েছে।',
  },
  25: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Affirms the Quran as the criterion between truth and falsehood and concludes with the serene qualities of the servants of the Most Merciful.',
    summaryBn:
      'সত্য ও মিথ্যার পার্থক্যকারী হিসেবে কুরআনের মর্যাদা এবং শেষে ‘ইবাদুর রাহমান’ (রহমানের প্রিয় বান্দাদের) গুণাবলি বর্ণিত হয়েছে।',
  },
  26: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Draws lessons from earlier prophets facing rejection and reassures believers that sincere truth endures beyond mockery.',
    summaryBn:
      'প্রত্যাখ্যানের মুখে পূর্ববর্তী নবীদের ধৈর্য ও সত্যের বিজয় তুলে ধরে মুমিনদের আশ্বস্ত করা হয়েছে।',
  },
  27: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Highlights gratitude for blessings and wisdom through the stories of Musa, Dawud, Sulayman, and the Queen of Sheba.',
    summaryBn:
      'মূসা, দাউদ, সুলাইমান (আ.) ও সাবা রানীর ঘটনার মাধ্যমে নেয়ামতের কৃতজ্ঞতা ও প্রজ্ঞার শিক্ষা তুলে ধরা হয়েছে।',
  },
  28: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Follows Prophet Musa’s early life and leadership to show how Allah protects the humble and reminds humanity to seek the Hereafter.',
    summaryBn:
      'নবী মূসা (আ.)-এর জীবনের ঘটনাপ্রবাহের মাধ্যমে দেখানো হয়েছে আল্লাহ কীভাবে বিনয়ীদের রক্ষা করেন ও আখিরাতের প্রস্তুতিকে অগ্রাধিকার দিতে বলেন।',
  },
  29: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reminds believers that faith is tested with sincerity, emphasizes steadfast prayer, and likens false reliance to a fragile spider’s web.',
    summaryBn:
      'ঈমান পরীক্ষার সত্যতা, সালাতে অবিচলতা এবং আল্লাহ ছাড়া অন্য কারো ওপর নির্ভরতাকে মাকড়সার ভঙ্গুর জালের সঙ্গে তুলনা করা হয়েছে।',
  },
  30: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Points to Allah’s signs in creation, mercy between spouses, human diversity, and the certainty of the Hereafter.',
    summaryBn:
      'সৃষ্টির নিদর্শনাবলি, দাম্পত্য ভালোবাসা ও রহমত, মানুষের ভাষা ও বর্ণের বৈচিত্র্য এবং আখিরাতের নিশ্চয়তা বর্ণিত হয়েছে।',
  },
  31: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Features the timeless counsel of wise Luqman to his son: avoid shirk, honor parents, establish prayer, stay patient, and walk humbly.',
    summaryBn:
      'প্রজ্ঞাবান লুকমান (আ.)-এর তাঁর পুত্রের প্রতি চিরন্তন উপদেশ—শিরক বর্জন, পিতামাতার সেবা, সালাত কায়েম, ধৈর্য ও বিনয়ী আচরণ।',
  },
  32: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ regularly recited Surah As-Sajdah together with Surah Al-Insan during the Fajr prayer on Fridays.',
    summaryBn:
      'নবী করীম ﷺ জুমার দিন ফজরের সালাতে নিয়মিতভাবে সূরা আস-সাজদাহ ও সূরা আল-ইনসান তিলাওয়াত করতেন।',
    reference: 'Sahih al-Bukhari 891; Sahih Muslim 880',
  },
  33: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Addresses the Battle of the Trench, household ethics, sending blessings upon the Prophet ﷺ, and trusting Allah under pressure.',
    summaryBn:
      'খন্দকের যুদ্ধ, পারিবারিক শিষ্টাচার, নবী ﷺ-এর প্রতি দরুদ পাঠ এবং কঠিন পরিস্থিতিতে আল্লাহর ওপর ভরসার শিক্ষা রয়েছে।',
  },
  34: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Contrasts grateful use of blessings with arrogance through the accounts of Dawud, Sulayman, and the people of Sheba.',
    summaryBn:
      'দাউদ ও সুলাইমান (আ.) এবং সাবাবাসীর ঘটনার মাধ্যমে নেয়ামতের কৃতজ্ঞতা বনাম অহংকারের পরিণতি তুলে ধরা হয়েছে।',
  },
  35: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Celebrates Allah as the Originator of the heavens and earth and reminds humanity not to be deceived by fleeting worldly life.',
    summaryBn:
      'আসমান ও জমিনের স্রষ্টা আল্লাহর মহিমা বর্ণনা করে ক্ষণস্থায়ী দুনিয়ার ধোঁকা থেকে সতর্ক করা হয়েছে।',
  },
  36: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Commonly circulated narrations declaring specific numeric rewards or calling this Surah the “heart of the Quran” are not graded authentic (Sahih). Its core Quranic themes are Tawhid, prophethood, signs in creation, and resurrection.',
    summaryBn:
      'এ সূরা সম্পর্কে প্রচলিত কিছু নির্দিষ্ট ফজিলত (যেমন “কুরআনের হৃদয়”) সহীহ হাদিসে প্রমাণিত নয়। তবে এর মূল বিষয়বস্তু তাওহীদ, রিসালাত, সৃষ্টির নিদর্শন ও পুনরুত্থান অত্যন্ত তাৎপর্যপূর্ণ।',
  },
  37: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Affirms the purity of worship through accounts of angels and prophets including Nuh, Ibrahim, Musa, Ilyas, Lut, and Yunus.',
    summaryBn:
      'ফেরেশতাগণ এবং নূহ, ইব্রাহীম, মূসা, ইলইয়াস, লূত ও ইউনুস (আ.)-এর ঘটনার মাধ্যমে নির্ভেজাল ইবাদতের শিক্ষা তুলে ধরা হয়েছে।',
  },
  38: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Highlights humility, repentance, and grateful endurance through the trials of Prophets Dawud, Sulayman, and Ayyub.',
    summaryBn:
      'নবী দাউদ, সুলাইমান ও আইয়ুব (আ.)-এর পরীক্ষার মাধ্যমে বিনয়, তাওবা ও কৃতজ্ঞ ধৈর্যের শিক্ষা দেওয়া হয়েছে।',
  },
  39: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Aishah (RA) reported that the Prophet ﷺ would not sleep until he recited Surah Al-Isra and Surah Az-Zumar.',
    summaryBn:
      'আয়েশা (রা.) বর্ণনা করেন যে নবী করীম ﷺ সূরা আল-ইসরা ও সূরা আয-যুমার তিলাওয়াত না করে ঘুমাতেন না।',
    reference: 'Jami’ at-Tirmidhi 2920 (graded Sahih)',
  },
  40: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Emphasizes Allah’s boundless forgiveness, the virtue of calling upon Him in supplication, and the courage of speaking truth.',
    summaryBn:
      'আল্লাহর অসীম ক্ষমা, তাঁর কাছে দোয়া করার মর্যাদা এবং সত্য প্রকাশে সাহসিকতার শিক্ষা এ সূরায় বর্ণিত।',
  },
  41: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Calls for responding to evil with goodness, patience, and reflecting on Allah’s signs both across horizons and within ourselves.',
    summaryBn:
      'মন্দের জবাব উত্তম আচরণে দেওয়া, ধৈর্য ধারণ এবং দিগন্ত ও নিজেদের মাঝে আল্লাহর নিদর্শন নিয়ে গভীর চিন্তার আহ্বান জানায়।',
  },
  42: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Highlights mutual consultation (Shura), forgiveness, unity of prophetic revelation, and relying on Allah for lasting provision.',
    summaryBn:
      'পারস্পরিক পরামর্শ (শূরা), ক্ষমা, নবীগণের ওহীর ঐক্য এবং স্থায়ী রিজিকের জন্য আল্লাহর ওপর নির্ভরতার শিক্ষা দেয়।',
  },
  43: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reminds believers that lasting honor lies in faith and righteous character rather than material ornament or wealth.',
    summaryBn:
      'চিরস্থায়ী মর্যাদা সম্পদ বা বাহ্যিক অলংকারে নয়, বরং ঈমান ও সৎ চরিত্রে নিহিত—এ সত্য স্মরণ করিয়ে দেয়।',
  },
  44: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Popular reports claiming automatic forgiveness for reciting this Surah on specific nights are not established as authentic (Sahih). Its theme addresses revelation, accountability, and the contrast between arrogance and piety.',
    summaryBn:
      'নির্দিষ্ট রাতে এ সূরা পাঠে গুনাহ মাফের প্রচলিত বর্ণনাগুলো সহীহ হাদিসে প্রমাণিত নয়। এর মূল বিষয়বস্তু ওহী, জবাবদিহিতা ও তাকওয়ার গুরুত্ব।',
  },
  45: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Encourages reflection on the orderly universe, warns against following mere desires, and affirms fair judgment for every soul.',
    summaryBn:
      'মহাবিশ্বের সুশৃঙ্খল ব্যবস্থায় চিন্তার আহ্বান, প্রবৃত্তির অনুসরণ থেকে সতর্কতা এবং প্রতিটি প্রাণের ন্যায্য বিচারের নিশ্চয়তা দেয়।',
  },
  46: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Teaches kindness to parents, steadfastness in proclaiming truth, and gratitude when reaching maturity.',
    summaryBn:
      'পিতামাতার প্রতি সদ্ব্যবহার, সত্যের পথে অবিচলতা এবং পরিণত বয়সে আল্লাহর প্রতি কৃতজ্ঞতার শিক্ষা তুলে ধরে।',
  },
  47: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Stresses sincere faith, righteous deeds, reflecting deeply upon the Quran, and guarding against hardness of heart.',
    summaryBn:
      'আন্তরিক ঈমান, সৎকর্ম, কুরআন নিয়ে গভীর চিন্তাভাবনা এবং অন্তরের কঠোরতা থেকে বাঁচার নির্দেশনা রয়েছে।',
  },
  48: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ said this Surah was revealed to him and was dearer to him than everything upon which the sun rises.',
    summaryBn:
      'নবী করীম ﷺ বলেছেন, তাঁর প্রতি এমন একটি সূরা অবতীর্ণ হয়েছে যা তাঁর কাছে সূর্য যে সবকিছুর ওপর উদিত হয় তার চেয়েও অধিক প্রিয়।',
    reference: 'Sahih al-Bukhari 4177, 5012',
  },
  49: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'A concise code of Islamic social etiquette: verify news, reconcile disputes, avoid mockery, suspicion, spying, and backbiting.',
    summaryBn:
      'ইসলামী সামাজিক শিষ্টাচারের সংক্ষিপ্ত মূলনীতি—সংবাদ যাচাই, বিরোধ মীমাংসা এবং উপহাস, কুধারণা, গোয়েন্দাগিরি ও গীবত বর্জন।',
  },
  50: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ frequently recited Surah Qaf from the pulpit during the Friday sermon (Khutbah) and in Eid prayers.',
    summaryBn:
      'নবী করীম ﷺ জুমার খুতবায় মিম্বরের ওপর থেকে নিয়মিত সূরা ক্বাফ তিলাওয়াত করতেন এবং ঈদের সালাতেও তা পাঠ করতেন।',
    reference: 'Sahih Muslim 873, 891',
  },
  51: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Affirms the certainty of the Hereafter and states clearly that Allah created humankind and jinn for His worship.',
    summaryBn:
      'আখিরাতের নিশ্চয়তা এবং মানুষ ও জিনকে আল্লাহর ইবাদতের জন্য সৃষ্টি করার উদ্দেশ্য স্পষ্টভাবে তুলে ধরে।',
  },
  52: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Evokes reverence for divine accountability, challenges denial with clear reason, and comforts the Prophet ﷺ to remain patient.',
    summaryBn:
      'পরকালীন জবাবদিহিতার অনুভূতি জাগ্রত করে, যুক্তির মাধ্যমে অবিশ্বাসের জবাব দেয় এবং নবী ﷺ-কে ধৈর্যের সান্ত্বনা দেয়।',
  },
  53: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Affirms the truthfulness of the Prophet’s revelation, rejects blind conjecture, and reminds that each soul bears its own deeds.',
    summaryBn:
      'ওহীর সত্যতা প্রতিষ্ঠা করে, ভিত্তিহীন ধারণা বর্জনের নির্দেশ দেয় এবং জানায় প্রতিটি মানুষ নিজের কর্মের দায় বহন করবে।',
  },
  54: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ recited Surah Al-Qamar paired with Surah Qaf during the Eid al-Fitr and Eid al-Adha prayers.',
    summaryBn:
      'নবী করীম ﷺ ঈদুল ফিতর ও ঈদুল আযহার সালাতে সূরা ক্বাফের সঙ্গে সূরা আল-কামার তিলাওয়াত করতেন।',
    reference: 'Sahih Muslim 891',
  },
  55: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'No specific authentic Hadith establishes extra rewards for this Surah (reports calling it the “bride of the Quran” are weak). It powerfully celebrates Allah’s mercy and countless blessings.',
    summaryBn:
      'এ সূরা সম্পর্কিত “কুরআনের বধূ” ধরনের বর্ণনাটি সহীহ নয়। তবে সূরাটি আল্লাহর অসীম রহমত ও নেয়ামতের অনুপম স্মারক।',
  },
  56: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'The widely circulated narration claiming nightly recitation prevents poverty is graded weak by major Hadith scholars. The Surah describes the Inevitable Hour and three groups of people on that Day.',
    summaryBn:
      'প্রতি রাতে এ সূরা পাঠে দারিদ্র্য দূর হওয়ার প্রচলিত বর্ণনাটি অধিকাংশ মুহাদ্দিসের মতে দুর্বল (যঈফ)। এতে কিয়ামত ও মানুষের তিনটি শ্রেণির বিবরণ রয়েছে।',
  },
  57: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Opens with universal glorification of Allah, invites hearts to humility and sincere charity, and puts worldly life into perspective.',
    summaryBn:
      'সকল সৃষ্টির আল্লাহর তাসবীহ ঘোষণার মাধ্যমে শুরু হয়ে অন্তরের বিনয়, আন্তরিক দান এবং দুনিয়ার প্রকৃত মূল্য তুলে ধরে।',
  },
  58: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Shows Allah’s closeness and care for the unheard, sets etiquette for private counsel and gatherings, and emphasizes steadfast loyalty.',
    summaryBn:
      'অসহায়ের ফরিয়াদ শোনার ব্যাপারে আল্লাহর করুণা, মজলিসের আদব এবং ঈমানী অবিচলতার শিক্ষা দেয়।',
  },
  59: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Narrations assigning specific numbers of angels to its final three verses are graded weak by major Hadith scholars. Those closing verses remain deeply inspiring for reflecting on Allah’s Beautiful Names.',
    summaryBn:
      'শেষ তিন আয়াত সম্পর্কে সত্তর হাজার ফেরেশতার দোয়ার বর্ণনাটি মুহাদ্দিসদের মতে দুর্বল। তবে শেষ আয়াতগুলোতে আল্লাহর সুন্দর নাম ও গুণাবলির অনুপম বর্ণনা রয়েছে।',
  },
  60: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Clarifies principled kindness, fairness, and justice toward peaceful non-Muslims alongside loyalty to truth and faith.',
    summaryBn:
      'শান্তিপ্রিয় অমুসলিমদের প্রতি ন্যায়বিচার ও সদাচরণ এবং ঈমানী দৃঢ়তার ভারসাম্যপূর্ণ নির্দেশনা রয়েছে।',
  },
  61: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Warns against saying what one does not practice and encourages sincere unity and dedication in serving the truth.',
    summaryBn:
      'যা আমল করা হয় না তা বলার বিষয়ে সতর্ক করে এবং সত্যের পথে আন্তরিক ঐক্য ও নিষ্ঠার আহ্বান জানায়।',
  },
  62: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ regularly recited Surah Al-Jumu’ah alongside Surah Al-Munafiqun in the Friday congregational prayer.',
    summaryBn:
      'নবী করীম ﷺ জুমার সালাতে নিয়মিতভাবে সূরা আল-জুমুআহ ও সূরা আল-মুনাফিকুন তিলাওয়াত করতেন।',
    reference: 'Sahih Muslim 879',
  },
  63: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Recited regularly alongside Surah Al-Jumu’ah by the Prophet ﷺ in the Friday prayer, warning against hypocrisy and urging timely charity.',
    summaryBn:
      'জুমার সালাতে সূরা আল-জুমুআহর সঙ্গে নবী ﷺ এ সূরা পাঠ করতেন। এতে মুনাফিকি থেকে সতর্ক ও সময়মতো দানের আহ্বান রয়েছে।',
    reference: 'Sahih Muslim 879',
  },
  64: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reminds believers that nothing happens except by Allah’s permission, urging patience, trust, and sincere charity.',
    summaryBn:
      'আল্লাহর অনুমতি ছাড়া কোনো বিপদ আসে না—এ বিশ্বাসে ধৈর্য, তাওয়াক্কুল ও আন্তরিক দানের শিক্ষা দেয়।',
  },
  65: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Details dignified rules for separation and family responsibility, emphasizing Taqwa and promising relief for those who rely on Allah.',
    summaryBn:
      'পারিবারিক বিচ্ছেদের মর্যাদাপূর্ণ বিধান, তাকওয়ার গুরুত্ব এবং আল্লাহর ওপর ভরসাকারীর জন্য উত্তরণের অঙ্গীকার রয়েছে।',
  },
  66: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Calls families to protect themselves from harm, turn to Allah in sincere repentance (Tawbatan Nasuha), and uphold integrity.',
    summaryBn:
      'পরিবারকে জাহান্নামের আগুন থেকে বাঁচানো, আন্তরিক তাওবা (তাওবাতান নাসূহ) এবং নৈতিক দৃঢ়তার আহ্বান জানায়।',
  },
  67: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'A Surah of thirty verses that intercedes for its reciter until they are forgiven. It reflects on Allah’s sovereign dominion and purposeful creation.',
    summaryBn:
      'ত্রিশ আয়াতবিশিষ্ট এ সূরা তার পাঠকারীর জন্য ক্ষমা পাওয়া পর্যন্ত সুপারিশ করতে থাকবে। এতে আল্লাহর সার্বভৌমত্ব ও সৃষ্টির প্রজ্ঞা বর্ণিত।',
    reference: 'Jami’ at-Tirmidhi 2891; Sunan Abi Dawud 1400; Sunan Ibn Majah 3786 (graded Hasan/Sahih)',
  },
  68: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Honors the Prophet’s noble character, warns against arrogance and stinginess through the story of the garden owners, and counsels patience.',
    summaryBn:
      'নবী ﷺ-এর মহান চরিত্রের প্রশংসা, বাগানের মালিকদের ঘটনার মাধ্যমে অহংকার থেকে সতর্কতা এবং ধৈর্যের উপদেশ রয়েছে।',
  },
  69: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Portrays the certainty of the Day of Judgment and contrasts receiving one’s record in joy versus regret.',
    summaryBn:
      'কিয়ামতের অনিবার্য সত্যতা এবং আমলনামা গ্রহণের আনন্দ ও অনুশোচনার চিত্র তুলে ধরে।',
  },
  70: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Describes human impatience and highlights those protected by steadfast prayer, charity, truthfulness, modesty, and honoring trusts.',
    summaryBn:
      'মানুষের অস্থির স্বভাবের বর্ণনা দিয়ে নিয়মিত সালাত, দান, সত্যবাদিতা, শালীনতা ও আমানত রক্ষাকারীদের মর্যাদা তুলে ধরে।',
  },
  71: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Relates Prophet Nuh’s centuries of patient invitation and emphasizes the abundant blessings tied to seeking Allah’s forgiveness (Istighfar).',
    summaryBn:
      'নবী নূহ (আ.)-এর দীর্ঘ ধৈর্যশীল দাওয়াত এবং ইস্তিগফারের (ক্ষমা প্রার্থনার) কল্যাণময় ফলাফল বর্ণিত হয়েছে।',
  },
  72: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Recounts a group of jinn listening in awe to the Quran and emphasizes that all worship and ultimate knowledge belong solely to Allah.',
    summaryBn:
      'জিনদের একটি দলের কুরআন শুনে মুগ্ধ হওয়ার ঘটনা এবং সকল ইবাদত ও গায়েবী জ্ঞান একমাত্র আল্লাহর—তা প্রতিষ্ঠা করে।',
  },
  73: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Encourages night prayer (Qiyam), measured and thoughtful recitation of the Quran, patience, and giving charity.',
    summaryBn:
      'রাতের সালাত (কিয়ামুল লাইল), থেমে থেমে চিন্তাশীল কুরআন তিলাওয়াত, ধৈর্য ও দানের উৎসাহ দেয়।',
  },
  74: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Calls the Prophet ﷺ to arise and warn humanity with purity, sincerity, and patience without seeking worldly return.',
    summaryBn:
      'পবিত্রতা, নিষ্ঠা ও ধৈর্যের সঙ্গে কোনো পার্থিব প্রতিদান ছাড়া দাওয়াত দেওয়ার আহ্বান জানানো হয়েছে।',
  },
  75: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Emphasizes the self-reproaching conscience, the certainty of resurrection, and Allah’s power to restore every fingertip.',
    summaryBn:
      'আত্মসমালোচনাকারী অন্তর, পুনরুত্থানের নিশ্চয়তা এবং আঙুলের ডগা পর্যন্ত পুনর্গঠনে আল্লাহর ক্ষমতার কথা বলে।',
  },
  76: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ regularly recited Surah Al-Insan alongside Surah As-Sajdah during the Fajr prayer on Fridays.',
    summaryBn:
      'নবী করীম ﷺ জুমার দিন ফজরের সালাতে নিয়মিতভাবে সূরা আস-সাজদাহর সঙ্গে সূরা আল-ইনসান তিলাওয়াত করতেন।',
    reference: 'Sahih al-Bukhari 891; Sahih Muslim 880',
  },
  77: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Repeatedly reminds humanity of the certainty of the Day of Decision and warns against denying clear truth.',
    summaryBn:
      'ফয়সালার দিনের নিশ্চয়তা বারবার স্মরণ করিয়ে স্পষ্ট সত্য অস্বীকার করার পরিণতি সম্পর্কে সতর্ক করে।',
  },
  78: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Points to creation—earth, mountains, sleep, night, day, and rain—as proofs of Allah’s wisdom and the coming resurrection.',
    summaryBn:
      'পৃথিবী, পাহাড়, ঘুম, রাত-দিন ও বৃষ্টির মতো নিদর্শন দেখিয়ে পুনরুত্থান ও পরকালের সত্যতা প্রমাণ করে।',
  },
  79: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Contrasts Pharaoh’s transgression with humility before Allah’s majesty, promising Paradise to those who restrain harmful desires.',
    summaryBn:
      'ফেরাউনের সীমালঙ্ঘন বনাম আল্লাহর সামনে বিনয়ের পরিণতি তুলে ধরে এবং প্রবৃত্তিকে সংযতকারীদের জন্য জান্নাতের সুসংবাদ দেয়।',
  },
  80: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Teaches equal dignity for every sincere seeker of knowledge regardless of social status and urges gratitude for daily sustenance.',
    summaryBn:
      'সামাজিক অবস্থান নির্বিশেষে প্রত্যেক সত্যিকার জ্ঞানান্বেষীর সমান মর্যাদার শিক্ষা ও প্রতিদিনের রিজিকের জন্য কৃতজ্ঞতা স্মরণ করিয়ে দেয়।',
  },
  81: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Depicts the cosmic transformation of the Final Hour and affirms the nobility of the angelic messenger and the truthfulness of the Quran.',
    summaryBn:
      'কিয়ামতের মহাজাগতিক পরিবর্তনের চিত্র এবং ওহীর বাহক ফেরেশতা ও কুরআনের সত্যতার ঘোষণা দেয়।',
  },
  82: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Asks humanity what has deceived them regarding their Most Generous Lord and reminds them that noble scribes record every deed.',
    summaryBn:
      'মহান দয়ালু রবের ব্যাপারে মানুষ কিসে প্রতারিত হয়েছে—তা স্মরণ করিয়ে প্রতিটি কাজের আমলনামা সংরক্ষণের কথা বলে।',
  },
  83: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Condemns dishonesty and short-changing others in measure and reminds believers of the eternal honor awaiting the righteous.',
    summaryBn:
      'মাপ ও ওজনে কম দেওয়াসহ যেকোনো প্রতারণার কঠোর সতর্কতা এবং নেককারদের চিরস্থায়ী সম্মানের সুসংবাদ দেয়।',
  },
  84: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reminds each person that they are steadily journeying toward meeting their Lord, where deeds will be weighed with fairness.',
    summaryBn:
      'প্রতিটি মানুষ ক্রমান্বয়ে তার রবের সাক্ষাতের দিকে এগিয়ে যাচ্ছে—যেখানে প্রতিটি কাজের ন্যায্য হিসাব হবে।',
  },
  85: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Honors steadfast believers persecuted for their faith and affirms Allah’s supreme authority over the Preserved Tablet.',
    summaryBn:
      'ঈমানের জন্য নির্যাতিত অবিচল মুমিনদের মর্যাদা এবং লাওহে মাহফূজে সংরক্ষিত আল্লাহর চূড়ান্ত ক্ষমতার কথা ঘোষণা করে।',
  },
  86: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reminds humanity that every soul has a watchful guardian and urges reflection on one’s humble origin and the decisive truth of the Quran.',
    summaryBn:
      'প্রতিটি প্রাণের ওপর একজন তত্ত্বাবধায়ক রয়েছেন—এ সত্য স্মরণ করিয়ে কুরআনের চূড়ান্ত সত্যতা ঘোষণা করে।',
  },
  87: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ frequently recited Surah Al-A’la alongside Surah Al-Ghashiyah during the Friday prayer and both Eid prayers.',
    summaryBn:
      'নবী করীম ﷺ জুমার সালাত এবং উভয় ঈদের সালাতে নিয়মিতভাবে সূরা আল-আলা ও সূরা আল-গাশিয়াহ তিলাওয়াত করতেন।',
    reference: 'Sahih Muslim 878',
  },
  88: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Recited regularly alongside Surah Al-A’la by the Prophet ﷺ in the Friday prayer and both Eid prayers.',
    summaryBn:
      'জুমার সালাত এবং উভয় ঈদের সালাতে সূরা আল-আলার সঙ্গে নবী করীম ﷺ এ সূরাটি তিলাওয়াত করতেন।',
    reference: 'Sahih Muslim 878',
  },
  89: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Warns against pride in temporary wealth, urges honoring orphans and feeding the needy, and welcomes the serene soul back to its Lord.',
    summaryBn:
      'অস্থায়ী সম্পদের অহংকার থেকে সতর্ক করে এতিমের সম্মান ও অভাবীর আহার দানের আহ্বান এবং প্রশান্ত আত্মাকে জান্নাতের সুসংবাদ দেয়।',
  },
  90: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Teaches that true virtue lies in climbing the steep path: freeing the oppressed, feeding the hungry, and counseling patience and mercy.',
    summaryBn:
      'সত্যিকার কল্যাণ নিহিত রয়েছে দুর্গম পথে অগ্রসর হওয়ায়—নির্যাতিতের মুক্তি, ক্ষুধার্তকে খাদ্যদান এবং ধৈর্য ও দয়ার উপদেশ দেওয়া।',
  },
  91: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Declares clearly that true success belongs to the one who purifies the soul, while ruin follows those who corrupt it.',
    summaryBn:
      'স্পষ্ট ঘোষণা দেয় যে সফল সে-ই যে নিজেকে (আত্মাকে) পরিশুদ্ধ করে, আর ব্যর্থ সে যে তাকে কলুষিত করে।',
  },
  92: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Contrasts generous God-conscious giving with miserliness, affirming that Allah eases the path according to one’s sincerity.',
    summaryBn:
      'আল্লাহভীতির সঙ্গে দানশীলতা ও কৃপণতার পরিণতির তুলনা করে আন্তরিকতার অনুযায়ী পথ সহজ করে দেওয়ার কথা বলে।',
  },
  93: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Deeply comforting revelation reassuring the Prophet ﷺ that Allah has not forsaken him, teaching care for orphans and gratitude for blessings.',
    summaryBn:
      'অত্যন্ত সান্ত্বনাময় সূরা—আল্লাহ তাঁর নবীকে পরিত্যাগ করেননি; এতে এতিমের প্রতি মমতা ও নেয়ামত প্রকাশের শিক্ষা রয়েছে।',
  },
  94: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Promises that with every hardship comes ease, encouraging believers to turn earnestly to their Lord after finishing worldly effort.',
    summaryBn:
      'প্রতিটি কষ্টের সঙ্গেই স্বস্তি রয়েছে—এ চিরন্তন আশ্বাস দিয়ে অবসরের পর একান্তে রবের প্রতি মনোনিবেশের শিক্ষা দেয়।',
  },
  95: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Affirms that Allah created humankind in the finest form, honoring those who believe and do righteous deeds with an unbroken reward.',
    summaryBn:
      'মানুষকে সর্বোত্তম অবয়বে সৃষ্টির ঘোষণা দিয়ে ঈমান ও সৎকর্মশীলদের জন্য নিরবচ্ছিন্ন পুরস্কারের সুসংবাদ দেয়।',
  },
  96: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Contains the very first verses revealed to the Prophet ﷺ—commanding reading in Allah’s name, honoring knowledge, and ending with prostration.',
    summaryBn:
      'নবী ﷺ-এর প্রতি অবতীর্ণ সর্বপ্রথম আয়াতগুলো এ সূরায় রয়েছে—আল্লাহর নামে পড়া, জ্ঞানের মর্যাদা এবং সিজদার মাধ্যমে নৈকট্য লাভ।',
  },
  97: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Quran itself affirms the extraordinary virtue of Laylat al-Qadr—the night the Quran was sent down—as better than a thousand months.',
    summaryBn:
      'কুরআন নিজেই লাইলাতুল কদরের অসামান্য ফজিলত ঘোষণা করেছে—যে রাতে কুরআন অবতীর্ণ হয়েছে তা হাজার মাসের চেয়েও উত্তম।',
    reference: 'Quran, Surah Al-Qadr (97:1–5)',
  },
  98: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Summarizes the timeless core of religion: worshipping Allah sincerely, establishing prayer, and giving Zakat.',
    summaryBn:
      'দ্বীনের চিরন্তন সারসংক্ষেপ—একনিষ্ঠভাবে আল্লাহর ইবাদত, সালাত কায়েম ও যাকাত আদায়।',
  },
  99: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Reminds humanity that on the Day of Resurrection even an atom’s weight of good or evil will be fully seen.',
    summaryBn:
      'কিয়ামতের দিন অণু পরিমাণ ভালো কিংবা মন্দ কাজের ফলাফলও মানুষ স্পষ্টভাবে দেখতে পাবে।',
  },
  100: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Exposes human ingratitude and excessive love of wealth, reminding all that secrets in the chests will be brought forth.',
    summaryBn:
      'মানুষের অকৃতজ্ঞতা ও সম্পদের প্রতি অতিমোহ তুলে ধরে অন্তরের সকল গোপন বিষয় প্রকাশের দিনটি স্মরণ করিয়ে দেয়।',
  },
  101: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Describes the awe of the Striking Hour when people’s scales of good deeds decide their eternal peace or regret.',
    summaryBn:
      'মহাধাক্কার (কিয়ামতের) ভয়াবহতা এবং সেদিন নেকির পাল্লা ভারী বা হালকা হওয়ার চূড়ান্ত পরিণতি বর্ণনা করে।',
  },
  102: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Warns against being distracted by rivalry for worldly increase and reminds humanity that we will be questioned about every blessing.',
    summaryBn:
      'দুনিয়াবি প্রতিযোগিতায় গাফেল হয়ে পড়া থেকে সতর্ক করে এবং প্রতিটি নেয়ামতের হিসাব দেওয়ার কথা স্মরণ করিয়ে দেয়।',
  },
  103: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'No specific Hadith reward is required to appreciate its depth; Imam ash-Shafi’i famously reflected that this short Surah alone suffices as guidance. It unites faith, righteous deeds, truth, and patience.',
    summaryBn:
      'কোনো নির্দিষ্ট হাদিসগত পুরস্কার না থাকলেও ইমাম শাফেয়ী (রহ.) মন্তব্য করেছিলেন যে মানুষের হিদায়াতের জন্য এ সূরাটিই যথেষ্ট। এতে ঈমান, সৎকর্ম, সত্য ও ধৈর্যের উপদেশ রয়েছে।',
  },
  104: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Condemns slander, backbiting, mocking others, and hoarding wealth as if it grants immortality.',
    summaryBn:
      'গীবত, পরনিন্দা, উপহাস এবং সম্পদকে চিরস্থায়ী মনে করে জমা করার মানসিকতা থেকে কঠোরভাবে সতর্ক করে।',
  },
  105: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Recalls how Allah protected the Sacred Ka’bah against the Army of the Elephant, demonstrating His unmatched protection and power.',
    summaryBn:
      'হস্তী বাহিনীর আক্রমণ থেকে আল্লাহ কীভাবে পবিত্র কাবাঘর রক্ষা করেছিলেন—তা স্মরণ করিয়ে আল্লাহর অসীম ক্ষমতার নিদর্শন তুলে ধরে।',
  },
  106: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Calls for gratitude and exclusive worship of the Lord of the Ka’bah, Who grants provision against hunger and safety against fear.',
    summaryBn:
      'ক্ষুধা থেকে মুক্তি ও ভয় থেকে নিরাপত্তা দানকারী কাবাঘরের রবের প্রতি কৃতজ্ঞতা ও একমাত্র তাঁরই ইবাদতের আহ্বান জানায়।',
  },
  107: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Warns against neglectful, show-off prayer and links genuine faith directly to kindness toward orphans, feeding the poor, and small acts of help.',
    summaryBn:
      'এতিমকে অবহেলা, অসহায়দের খাদ্য না দেওয়া, লোকদেখানো সালাত এবং ছোটখাটো সাহায্য বন্ধ করার বিরুদ্ধে সতর্ক করে।',
  },
  108: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Glad tidings revealed to the Prophet ﷺ granting him Al-Kawthar—abundant goodness and the blessed river in Paradise.',
    summaryBn:
      'নবী করীম ﷺ-কে ‘আল-কাউসার’ (অফুরন্ত কল্যাণ ও জান্নাতের পবিত্র নহর) প্রদানের সুসংবাদ হিসেবে এ সূরা অবতীর্ণ হয়েছে।',
    reference: 'Sahih Muslim 400; Sahih al-Bukhari 4964, 6581',
  },
  109: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ regularly recited it in the Sunnah prayers before Fajr and after Maghrib, and recommended it before sleep as a clear declaration of pure monotheism.',
    summaryBn:
      'নবী করীম ﷺ ফজরের পূর্বের ও মাগরিবের পরের সুন্নাত সালাতে এটি নিয়মিত পাঠ করতেন এবং শিরক থেকে মুক্ত থাকার ঘোষণা হিসেবে ঘুমানোর আগে পাঠের নির্দেশ দিয়েছেন।',
    reference: 'Sahih Muslim 726; Sunan Abi Dawud 5055 (graded Sahih)',
  },
  110: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Signaled the fulfillment of the Prophet’s ﷺ mission and guided him to celebrate Allah’s praise and seek His forgiveness.',
    summaryBn:
      'নবী করীম ﷺ-এর দাওয়াতি মিশনের পরিপূর্ণতার ইঙ্গিত বহন করে এবং আল্লাহর প্রশংসা ও ক্ষমা প্রার্থনার নির্দেশ দেয়।',
    reference: 'Sahih al-Bukhari 4970',
  },
  111: {
    hasSpecificAuthenticVirtue: false,
    summaryEn:
      'Shows that wealth and status offer zero protection to those who persistently oppose truth and harm the innocent.',
    summaryBn:
      'যারা অবিচলভাবে সত্যের বিরোধিতা করে ও নিরপরাধদের কষ্ট দেয়, তাদের সম্পদ ও প্রতিপত্তি কোনো কাজে আসে না।',
  },
  112: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'The Prophet ﷺ affirmed that Surah Al-Ikhlas equals one-third of the Quran in reward. He also recited it with Al-Falaq and An-Nas before sleep and after obligatory prayers.',
    summaryBn:
      'নবী করীম ﷺ বলেছেন, সূরা আল-ইখলাস সওয়াবের দিক থেকে কুরআনের এক-তৃতীয়াংশের সমান। ঘুমানোর আগে ও ফরজ সালাতের পর তিনি এটি ফালাক ও নাসের সঙ্গে পাঠ করতেন।',
    reference: 'Sahih al-Bukhari 5013, 5015, 5017; Sahih Muslim 811',
  },
  113: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'One of the Mu’awwidhat (Surahs of seeking refuge). The Prophet ﷺ recited it with Surah An-Nas and Al-Ikhlas before sleep and after obligatory prayers for protection from harm.',
    summaryBn:
      '‘মুআউওয়াযাত’ (আশ্রয় প্রার্থনার সূরা)-এর অন্যতম। ঘুমানোর আগে ও ফরজ সালাতের পর অনিষ্ট থেকে সুরক্ষার জন্য নবী ﷺ এটি সূরা নাস ও ইখলাসের সঙ্গে পাঠ করতেন।',
    reference: 'Sahih al-Bukhari 5017; Sahih Muslim 814; Sunan Abi Dawud 1523',
  },
  114: {
    hasSpecificAuthenticVirtue: true,
    summaryEn:
      'Paired with Surah Al-Falaq as unmatched supplications for seeking Allah’s refuge against every whispering temptation and hidden harm.',
    summaryBn:
      'সূরা আল-ফালাকের সঙ্গে একত্রে সকল কুমন্ত্রণা ও গোপন অনিষ্ট থেকে আল্লাহর আশ্রয় প্রার্থনার জন্য অতুলনীয় সূরা।',
    reference: 'Sahih al-Bukhari 5017; Sahih Muslim 814; Sunan Abi Dawud 1523',
  },
};

export function getSurahVirtue(surahNumber: number): SurahVirtueEntry {
  return (
    SURAH_VIRTUES[surahNumber] ?? {
      hasSpecificAuthenticVirtue: false,
      summaryEn:
        'No specific authentic virtue has been established in Sahih Hadith for this Surah. Reflect on its verses for guidance and remembrance of Allah.',
      summaryBn:
        'এই সূরার জন্য সহীহ হাদিসে নির্দিষ্ট কোনো আলাদা ফজিলত প্রমাণিত নয়। এর আয়াতসমূহ হিদায়াত ও আল্লাহর স্মরণের জন্য গভীরভাবে অনুধাবন করুন।',
    }
  );
}
