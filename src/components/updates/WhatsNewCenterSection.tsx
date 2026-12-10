import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  APP_ANNOUNCEMENTS,
  CATEGORY_LABELS,
  CURRENT_APP_VERSION,
  pickLocalizedText,
} from '../../data/appUpdates';
import type { AnnouncementStatus, AppAnnouncement } from '../../types/noor';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  getAnnouncementStatus,
  getSortedAnnouncements,
} from '../../utils/updateTracker';
import { EmptyState, SurfaceCard } from '../ui/CommonUI';

type UpdatesFilter = 'all' | 'unseen' | 'features' | 'improvements';

export function WhatsNewCenterSection() {
  const {
    preferences,
    announcementStates,
    unreadAnnouncementsCount,
    exploreWhatsNewAnnouncement,
    markAllAnnouncementsSeen,
  } = useNoor();

  const [filter, setFilter] = useState<UpdatesFilter>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const lang = preferences.language ?? 'en';

  useEffect(() => {
    void markAllAnnouncementsSeen();
  }, [markAllAnnouncementsSeen]);

  const orderedAnnouncements = useMemo(
    () => getSortedAnnouncements(APP_ANNOUNCEMENTS, { includeInactive: false }),
    []
  );

  const filteredAnnouncements = useMemo(() => {
    return orderedAnnouncements.filter((item) => {
      const status = getAnnouncementStatus(item.id, announcementStates);
      if (filter === 'unseen') {
        return status === 'unseen' || status === 'seen';
      }
      if (filter === 'features') {
        return item.category === 'new_feature' || item.category === 'ui_update';
      }
      if (filter === 'improvements') {
        return (
          item.category === 'improvement' ||
          item.category === 'bug_fix' ||
          item.category === 'app_update' ||
          item.category === 'important_notice'
        );
      }
      return true;
    });
  }, [orderedAnnouncements, announcementStates, filter]);

  const statusMeta = (status: AnnouncementStatus) => {
    if (status === 'explored') {
      return {
        label: lang === 'bn' ? 'দেখা হয়েছে' : lang === 'ar' ? 'تم الاستكشاف' : 'Explored',
        color: 'text-emerald-700 dark:text-emerald-300',
        Icon: CheckCircle2,
      };
    }
    if (status === 'skipped') {
      return {
        label: lang === 'bn' ? 'এড়িয়ে গেছেন' : lang === 'ar' ? 'تم التخطي' : 'Skipped',
        color: 'text-[#5C7896] dark:text-[#86A4C4]',
        Icon: EyeOff,
      };
    }
    if (status === 'seen') {
      return {
        label: lang === 'bn' ? 'পঠিত' : lang === 'ar' ? 'شوهد' : 'Seen',
        color: 'text-sky-700 dark:text-cyan-300',
        Icon: Eye,
      };
    }
    return {
      label: lang === 'bn' ? 'নতুন' : lang === 'ar' ? 'جديد' : 'New',
      color: 'text-amber-600 dark:text-amber-300',
      Icon: Sparkles,
    };
  };

  const titleText =
    lang === 'bn'
      ? 'নতুন আপডেট ও ফিচার কেন্দ্র'
      : lang === 'ar'
        ? 'مركز التحديثات والميزات الجديدة'
        : "What's New & Update History";
  const subtitleText =
    lang === 'bn'
      ? `নূর এআই সংস্করণ v${CURRENT_APP_VERSION} · সকল নতুন ফিচার, ডিজাইন আপডেট ও উন্নয়ন এক জায়গায় দেখুন`
      : lang === 'ar'
        ? `نور AI الإصدار v${CURRENT_APP_VERSION} · تصفح كافة التحديثات والميزات الجديدة`
        : `Noor AI v${CURRENT_APP_VERSION} · Browse recent releases, design upgrades, and interactive walkthroughs anytime`;

  const filterButtons: Array<{ id: UpdatesFilter; label: string }> = [
    {
      id: 'all',
      label:
        lang === 'bn'
          ? `সব আপডেট (${orderedAnnouncements.length})`
          : lang === 'ar'
            ? `الكل (${orderedAnnouncements.length})`
            : `All Releases (${orderedAnnouncements.length})`,
    },
    {
      id: 'features',
      label:
        lang === 'bn'
          ? 'নতুন ফিচার ও ডিজাইন'
          : lang === 'ar'
            ? 'الميزات والواجهة'
            : 'Features & UI',
    },
    {
      id: 'improvements',
      label:
        lang === 'bn'
          ? 'উন্নয়ন ও অ্যাপ'
          : lang === 'ar'
            ? 'التحسينات'
            : 'Improvements',
    },
    {
      id: 'unseen',
      label:
        lang === 'bn'
          ? 'অদেখা / মুলতুবি'
          : lang === 'ar'
            ? 'غير مستكشف'
            : 'Not Explored Yet',
    },
  ];

  const handleOpenUpdate = (item: AppAnnouncement) => {
    void exploreWhatsNewAnnouncement(item, { fromPopup: false });
  };

  return (
    <div id="whats-new-center">
      <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-sky-600 text-white shadow-md shadow-teal-500/25 flex items-center justify-center shrink-0">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF] flex items-center gap-2">
              <span>{titleText}</span>
              {unreadAnnouncementsCount > 0 && (
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  · {unreadAnnouncementsCount} unread
                </span>
              )}
            </h3>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5">
              {subtitleText}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void markAllAnnouncementsSeen()}
          className="min-h-[38px] px-3 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-sky-50/80 dark:bg-[#0D2140] text-xs font-semibold text-sky-700 dark:text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>
            {lang === 'bn'
              ? 'সবগুলো পঠিত চিহ্নিত'
              : lang === 'ar'
                ? 'تحديد الكل كمقروء'
                : 'Mark all seen'}
          </span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setFilter(btn.id)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              filter === btn.id
                ? 'bg-gradient-to-r from-emerald-500 to-sky-600 text-white border-transparent shadow-sm'
                : 'border-sky-300/45 dark:border-sky-400/20 bg-white/70 dark:bg-[#09152B] text-[#496584] dark:text-[#98B4D4] hover:border-sky-400/70'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {filteredAnnouncements.length === 0 ? (
        <EmptyState
          title={
            lang === 'bn'
              ? 'সব আপডেট দেখা হয়ে গেছে'
              : lang === 'ar'
                ? 'تم استكشاف جميع التحديثات'
                : 'All caught up'
          }
          description={
            lang === 'bn'
              ? 'নতুন কোনো আপডেট বা ফিচার যুক্ত হলে এখানে স্বয়ংক্রিয়ভাবে দেখা যাবে।'
              : lang === 'ar'
                ? 'لقد اطلعت على جميع الميزات الحالية في هذا الفلتر.'
                : 'You have explored every announcement in this filter. Switch tabs to revisit past releases anytime.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredAnnouncements.map((item) => {
            const status = getAnnouncementStatus(item.id, announcementStates);
            const meta = statusMeta(status);
            const StatusIcon = meta.Icon;
            const title = pickLocalizedText(item.title, lang);
            const description = pickLocalizedText(item.description, lang);
            const categoryLabel = pickLocalizedText(CATEGORY_LABELS[item.category], lang);
            const highlights = item.highlights[lang] ?? item.highlights.en;
            const imgBroken = Boolean(failedImages[item.id]);

            return (
              <article
                key={item.id}
                data-testid={`whats-new-item-${item.id}`}
                className="rounded-2xl border border-sky-200/80 dark:border-sky-400/20 bg-white/75 dark:bg-[#09152B]/90 overflow-hidden transition-colors"
              >
                <div className="p-4 sm:p-5 flex flex-col md:flex-row gap-4">
                  {item.image && !imgBroken && (
                    <div className="w-full md:w-44 h-32 md:h-auto rounded-xl overflow-hidden border border-sky-200/70 dark:border-sky-400/20 bg-[#0A2547] shrink-0">
                      <img
                        src={resolvePublicAsset(item.image)}
                        alt={title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-[#496584] dark:text-[#98B4D4] tabular-nums">
                        <span className="font-bold text-sky-700 dark:text-cyan-300">
                          v{item.version}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.releaseDate}</span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${meta.color}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    <h4 className="font-display text-base sm:text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF] leading-snug">
                      {title}
                    </h4>

                    <p className="text-xs sm:text-sm leading-relaxed text-[#425E7D] dark:text-[#A3BFE0]">
                      {description}
                    </p>

                    {highlights.length > 0 && (
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                        {highlights.map((bullet, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-1.5 text-xs text-[#2B496B] dark:text-[#CBE0F7]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-sky-200/50 dark:border-sky-400/15">
                      <span className="text-xs text-[#5C7896] dark:text-[#86A4C4]">
                        {pickLocalizedText(item.targetLabel, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenUpdate(item)}
                        className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-600 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer"
                      >
                        <span>
                          {status === 'explored'
                            ? lang === 'bn'
                              ? 'পুনরায় দেখুন'
                              : lang === 'ar'
                                ? 'عرض مجدداً'
                                : 'Revisit Feature'
                            : lang === 'bn'
                              ? 'ফিচার দেখুন'
                              : lang === 'ar'
                                ? 'استكشف الميزة'
                                : 'Explore Feature'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </SurfaceCard>
    </div>
  );
}
