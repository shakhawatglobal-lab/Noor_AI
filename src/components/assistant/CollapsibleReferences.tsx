import React, { useEffect, useId, useState } from 'react';
import { BookOpen, ChevronDown, ExternalLink } from 'lucide-react';
import type {
  AIHadithReference,
  AIQuranReference,
  AISourceCitationMeta,
  CitationVerificationStatus,
} from '../../types/noor';

interface CollapsibleReferencesProps {
  quranRefs: AIQuranReference[];
  hadithRefs: AIHadithReference[];
  sourcesUsed: AISourceCitationMeta[];
  defaultExpanded?: boolean;
}

function formatVerificationLabel(status?: CitationVerificationStatus): {
  label: string;
  toneClass: string;
} {
  if (status === 'verified_retrieved') {
    return {
      label: 'Verified · Retrieved',
      toneClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }
  if (status === 'valid_reference_unverified_text') {
    return {
      label: 'Reference Valid · Text Not Retrieved',
      toneClass: 'text-amber-700 dark:text-amber-300',
    };
  }
  return {
    label: 'Unverified / Invalid Reference',
    toneClass: 'text-rose-700 dark:text-rose-300',
  };
}

function formatSourceStatusLabel(status?: string): string {
  if (status === 'verified_primary') return 'Verified Primary';
  if (status === 'verified_translation') return 'Verified Translation';
  if (status === 'reviewed_reference') return 'Reviewed Reference';
  return 'Unverified';
}

function extractSafeUrl(obj: unknown): string | null {
  if (!obj || typeof obj !== 'object') return null;
  const candidate =
    (obj as { url?: unknown; sourceUrl?: unknown }).url ??
    (obj as { sourceUrl?: unknown }).sourceUrl;
  if (typeof candidate !== 'string' || !candidate.trim()) return null;
  try {
    const parsed = new URL(candidate.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export function CollapsibleReferences({
  quranRefs,
  hadithRefs,
  sourcesUsed,
  defaultExpanded = false,
}: CollapsibleReferencesProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const panelId = useId();

  useEffect(() => {
    setExpanded(defaultExpanded);
  }, [defaultExpanded]);

  const validQuran = quranRefs.filter((r) => r && typeof r === 'object');
  const validHadith = hadithRefs.filter((r) => r && typeof r === 'object');
  const validSources = sourcesUsed.filter((s) => s && typeof s.title === 'string' && s.title.trim());

  const totalCount = validQuran.length + validHadith.length + validSources.length;
  if (totalCount === 0) {
    return null;
  }

  return (
    <div className="pt-1">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        data-testid="toggle-references-btn"
        onClick={() => setExpanded((prev) => !prev)}
        className="group inline-flex min-h-[34px] items-center gap-2 rounded-full border border-[#E3DCC8] dark:border-[#1E423B] bg-[#FAF6EC]/85 dark:bg-[#0D2521]/75 hover:border-[#0D9488]/45 dark:hover:border-[#5CD0BF]/45 px-3 py-1 text-xs font-medium text-[#2A534E] dark:text-[#AED5CD] transition-colors cursor-pointer whitespace-nowrap"
      >
        <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-[#0B6862] dark:text-[#66D8C7]" />
        <span className="tabular-nums">
          Sources &amp; References ({totalCount})
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-[#5C7A75] dark:text-[#86AFA8] transition-transform duration-200 ${
            expanded ? 'rotate-180' : 'rotate-0'
          }`}
        />
      </button>

      <div
        id={panelId}
        aria-hidden={!expanded}
        className={`grid transition-[grid-template-rows,opacity,margin] duration-250 ease-out ${
          expanded
            ? 'grid-rows-[1fr] opacity-100 mt-3'
            : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">
          <div className="rounded-xl border border-[#E3DCC8] dark:border-[#1E423B] bg-[#FAF7EF]/90 dark:bg-[#0A1E1B]/85 px-4 py-3.5 space-y-4 text-xs">
            {/* Quran Citations */}
            {validQuran.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-[11.5px] font-semibold text-[#0B4F4A] dark:text-[#66D8C7]">
                  Quran References
                </p>
                <div className="divide-y divide-[#E7E0CE] dark:divide-[#193832]">
                  {validQuran.map((ref, idx) => {
                    const vMeta = formatVerificationLabel(ref.verificationStatus);
                    const safeUrl = extractSafeUrl(ref);
                    return (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#132E2A] dark:text-[#EEF7F4]">
                            {ref.surahAndAyah || 'Quran Reference'}
                          </span>
                          <span className={`text-[11px] font-medium ${vMeta.toneClass}`}>
                            {vMeta.label}
                          </span>
                        </div>
                        {ref.arabicText && (
                          <p
                            dir="rtl"
                            className="font-arabic text-lg leading-[1.95] text-[#132E2A] dark:text-[#F0F7F4] text-right pt-0.5"
                          >
                            {ref.arabicText}
                          </p>
                        )}
                        {ref.translationText && (
                          <p className="text-[12.5px] leading-relaxed text-[#2F4E4A] dark:text-[#C4DDD6]">
                            “{ref.translationText}”
                          </p>
                        )}
                        {ref.summary && (
                          <p className="text-[12px] leading-relaxed text-[#526D69] dark:text-[#98B9B2]">
                            {ref.summary}
                          </p>
                        )}
                        {(ref.sourceTitle || safeUrl) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5C7873] dark:text-[#8FB0A9]">
                            {ref.sourceTitle && <span>Source: {ref.sourceTitle}</span>}
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0B6862] dark:text-[#66D8C7] hover:underline"
                              >
                                <span>Open reference</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Hadith References */}
            {validHadith.length > 0 && (
              <div
                className={`space-y-2.5 ${
                  validQuran.length > 0
                    ? 'pt-3 border-t border-[#E3DCC8] dark:border-[#1E423B]'
                    : ''
                }`}
              >
                <p className="text-[11.5px] font-semibold text-[#8C6B1F] dark:text-[#DFB860]">
                  Hadith References
                </p>
                <div className="divide-y divide-[#E7E0CE] dark:divide-[#193832]">
                  {validHadith.map((ref, idx) => {
                    const vMeta = formatVerificationLabel(ref.verificationStatus);
                    const safeUrl = extractSafeUrl(ref);
                    return (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#132E2A] dark:text-[#EEF7F4]">
                            {ref.collectionAndNumber || 'Hadith Reference'}
                          </span>
                          <span className={`text-[11px] font-medium ${vMeta.toneClass}`}>
                            {ref.gradingOrStatus || vMeta.label}
                          </span>
                        </div>
                        {ref.narrator && (
                          <p className="text-[11.5px] text-[#5C7873] dark:text-[#8FB0A9]">
                            Narrated by {ref.narrator}
                          </p>
                        )}
                        {ref.arabicText && (
                          <p
                            dir="rtl"
                            className="font-arabic text-base leading-[1.9] text-[#132E2A] dark:text-[#F0F7F4] text-right pt-0.5"
                          >
                            {ref.arabicText}
                          </p>
                        )}
                        {ref.summary && (
                          <p className="text-[12px] leading-relaxed text-[#2F4E4A] dark:text-[#C4DDD6]">
                            {ref.summary}
                          </p>
                        )}
                        {(ref.sourceTitle || safeUrl) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5C7873] dark:text-[#8FB0A9]">
                            {ref.sourceTitle && <span>Source: {ref.sourceTitle}</span>}
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0B6862] dark:text-[#66D8C7] hover:underline"
                              >
                                <span>Open reference</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Scholarly / Consulted Knowledge Sources */}
            {validSources.length > 0 && (
              <div
                className={`space-y-2 ${
                  validQuran.length > 0 || validHadith.length > 0
                    ? 'pt-3 border-t border-[#E3DCC8] dark:border-[#1E423B]'
                    : ''
                }`}
              >
                <p className="text-[11.5px] font-semibold text-[#4C6864] dark:text-[#9AB9B2]">
                  Consulted Sources
                </p>
                <ul className="space-y-1.5">
                  {validSources.map((src, idx) => {
                    const safeUrl = extractSafeUrl(src);
                    return (
                      <li
                        key={src.sourceId || idx}
                        className="flex flex-wrap items-baseline justify-between gap-2 text-[12px] text-[#2B4945] dark:text-[#C3DCD5]"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0B6862] dark:text-[#66D8C7] hover:underline"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                        </span>
                        <span className="text-[11px] text-[#5C7873] dark:text-[#8FB0A9] shrink-0">
                          {formatSourceStatusLabel(src.verificationStatus)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
