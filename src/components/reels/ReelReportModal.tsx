import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Flag, X } from 'lucide-react';
import type { AppLanguage } from '../../types/noor';
import type { PublicReelItem, ReelReportReason } from '../../types/reels';
import { api } from '../../services/api';

const REPORT_REASONS: Array<{
  id: ReelReportReason;
  label: Record<AppLanguage, string>;
}> = [
  {
    id: 'inappropriate',
    label: {
      en: 'Inappropriate content',
      bn: 'অনুপযুক্ত বিষয়বস্তু',
      ar: 'محتوى غير لائق',
    },
  },
  {
    id: 'misleading',
    label: {
      en: 'Misleading or inaccurate Islamic info',
      bn: 'ভ্রান্ত বা ভুল ইসলামিক তথ্য',
      ar: 'معلومات دينية مضللة أو غير دقيقة',
    },
  },
  {
    id: 'broken_embed',
    label: {
      en: 'Video does not play / broken link',
      bn: 'ভিডিও চলে না বা লিংক নষ্ট',
      ar: 'الفيديو لا يعمل أو الرابط معطل',
    },
  },
  {
    id: 'copyright',
    label: {
      en: 'Copyright or attribution issue',
      bn: 'কপিরাইট বা সূত্রের সমস্যা',
      ar: 'مشكلة حقوق نشر أو إسناد',
    },
  },
  {
    id: 'spam',
    label: {
      en: 'Spam or unrelated content',
      bn: 'স্প্যাম বা অপ্রাসঙ্গিক',
      ar: 'محتوى مزعج أو غير مرتبط',
    },
  },
  {
    id: 'other',
    label: {
      en: 'Other concern',
      bn: 'অন্যান্য',
      ar: 'سبب آخر',
    },
  },
];

export function ReelReportModal({
  reel,
  lang,
  onClose,
}: {
  reel: PublicReelItem | null;
  lang: AppLanguage;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReelReportReason>('inappropriate');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!reel) return;
    setReason('inappropriate');
    setDetails('');
    setError(null);
    setDone(false);
  }, [reel]);

  useEffect(() => {
    if (!reel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onBack = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('qalb:back', onBack);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('qalb:back', onBack);
    };
  }, [reel, onClose]);

  if (!reel || typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.reels.report(reel.id, {
        reason,
        details: details.trim() || undefined,
      });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'রিপোর্ট পাঠানো যায়নি। পরে আবার চেষ্টা করুন।'
            : lang === 'ar'
              ? 'تعذر إرسال البلاغ. يرجى المحاولة لاحقاً.'
              : 'Could not submit report. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qalb-reel-report-title"
      className="fixed inset-0 z-[94] flex items-center justify-center bg-[#061830]/75 backdrop-blur-md p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="w-full max-w-md rounded-3xl overflow-hidden border border-slate-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09172E] shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-sky-400/15">
          <div className="flex items-center gap-2.5 min-w-0">
            <Flag className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0" />
            <h2
              id="qalb-reel-report-title"
              className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate"
            >
              {lang === 'bn' ? 'ভিডিও রিপোর্ট করুন' : lang === 'ar' ? 'الإبلاغ عن الفيديو' : 'Report Video'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="p-6 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {lang === 'bn'
                ? 'আপনার রিপোর্ট গ্রহণ করা হয়েছে। ধন্যবাদ।'
                : lang === 'ar'
                  ? 'تم استلام بلاغك بنجاح. شكراً لك.'
                  : 'Thank you. Your report has been received for moderation review.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-6 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'bn' ? 'ঠিক আছে' : lang === 'ar' ? 'حسناً' : 'Done'}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
            <p className="text-xs text-[#5C7896] dark:text-[#98B4D4] line-clamp-2">
              {reel.title}
            </p>

            <div className="space-y-1.5">
              {REPORT_REASONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors ${
                    reason === opt.id
                      ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/35 text-teal-900 dark:text-teal-100'
                      : 'border-slate-200 dark:border-sky-400/18 text-[#1E3B5A] dark:text-[#DCEBFF]'
                  }`}
                >
                  <input
                    type="radio"
                    name="reel-report-reason"
                    value={opt.id}
                    checked={reason === opt.id}
                    onChange={() => setReason(opt.id)}
                    className="accent-teal-600"
                  />
                  <span>{opt.label[lang]}</span>
                </label>
              ))}
            </div>

            <textarea
              rows={3}
              maxLength={400}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'অতিরিক্ত তথ্য (ঐচ্ছিক)'
                  : lang === 'ar'
                    ? 'تفاصيل إضافية (اختياري)'
                    : 'Additional details (optional)'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#0C1D38] px-3 py-2 text-xs text-[#0C1E38] dark:text-[#F0F7FF] focus:outline-none focus:ring-2 focus:ring-teal-500/50"
            />

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-300">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-sky-400/20 text-xs font-semibold text-[#496584] dark:text-[#98B4D4] cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {submitting
                  ? lang === 'bn'
                    ? 'পাঠানো হচ্ছে...'
                    : lang === 'ar'
                      ? 'جارٍ الإرسال...'
                      : 'Submitting...'
                  : lang === 'bn'
                    ? 'রিপোর্ট পাঠান'
                    : lang === 'ar'
                      ? 'إرسال البلاغ'
                      : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
