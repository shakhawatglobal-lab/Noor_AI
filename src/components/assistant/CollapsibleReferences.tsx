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
    label: 'Unverified Reference',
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
    <div className="pt-0.5">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        data-testid="toggle-references-btn"
        onClick={() => setExpanded((prev) => !prev)}
        className="group inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2 -ms-2 text-[12px] font-medium text-[var(--ai-text-muted)] hover:text-[var(--ai-text)] hover:bg-[var(--ai-hover)] transition-colors cursor-pointer whitespace-nowrap"
      >
        <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-[var(--ai-accent-text)] shrink-0" />
        <span className="tabular-nums">
          Sources &amp; References ({totalCount})
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-[var(--ai-text-subtle)] transition-transform duration-200 ${
            expanded ? 'rotate-180' : 'rotate-0'
          }`}
        />
      </button>

      <div
        id={panelId}
        aria-hidden={!expanded}
        className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
          expanded
            ? 'grid-rows-[1fr] opacity-100 mt-2'
            : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">
          <div className="rounded-xl border border-[var(--ai-border)] bg-[var(--ai-surface)] px-3.5 py-3 space-y-3.5 text-xs">
            {/* Quran Citations */}
            {validQuran.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11.5px] font-semibold text-[var(--ai-accent-text)]">
                  Quran References
                </p>
                <div className="divide-y divide-[var(--ai-border)]">
                  {validQuran.map((ref, idx) => {
                    const vMeta = formatVerificationLabel(ref.verificationStatus);
                    const safeUrl = extractSafeUrl(ref);
                    return (
                      <div key={idx} className="py-2 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[var(--ai-text)]">
                            {ref.surahAndAyah || 'Quran Reference'}
                          </span>
                          <span className={`text-[11px] font-medium ${vMeta.toneClass}`}>
                            {vMeta.label}
                          </span>
                        </div>
                        {ref.arabicText && (
                          <p
                            dir="rtl"
                            className="font-arabic text-[1.15rem] leading-[1.95] text-[var(--ai-text)] text-right pt-0.5"
                          >
                            {ref.arabicText}
                          </p>
                        )}
                        {ref.translationText && (
                          <p className="text-[12.5px] leading-relaxed text-[var(--ai-text-muted)]">
                            “{ref.translationText}”
                          </p>
                        )}
                        {ref.summary && (
                          <p className="text-[12px] leading-relaxed text-[var(--ai-text-muted)]">
                            {ref.summary}
                          </p>
                        )}
                        {(ref.sourceTitle || safeUrl) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ai-text-subtle)]">
                            {ref.sourceTitle && <span>Source: {ref.sourceTitle}</span>}
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--ai-accent-text)] hover:underline"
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
                className={`space-y-2 ${
                  validQuran.length > 0 ? 'pt-3 border-t border-[var(--ai-border)]' : ''
                }`}
              >
                <p className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-300">
                  Hadith References
                </p>
                <div className="divide-y divide-[var(--ai-border)]">
                  {validHadith.map((ref, idx) => {
                    const vMeta = formatVerificationLabel(ref.verificationStatus);
                    const safeUrl = extractSafeUrl(ref);
                    return (
                      <div key={idx} className="py-2 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[var(--ai-text)]">
                            {ref.collectionAndNumber || 'Hadith Reference'}
                          </span>
                          <span className={`text-[11px] font-medium ${vMeta.toneClass}`}>
                            {ref.gradingOrStatus || vMeta.label}
                          </span>
                        </div>
                        {ref.narrator && (
                          <p className="text-[11.5px] text-[var(--ai-text-subtle)]">
                            Narrated by {ref.narrator}
                          </p>
                        )}
                        {ref.arabicText && (
                          <p
                            dir="rtl"
                            className="font-arabic text-base leading-[1.9] text-[var(--ai-text)] text-right pt-0.5"
                          >
                            {ref.arabicText}
                          </p>
                        )}
                        {ref.summary && (
                          <p className="text-[12px] leading-relaxed text-[var(--ai-text-muted)]">
                            {ref.summary}
                          </p>
                        )}
                        {(ref.sourceTitle || safeUrl) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ai-text-subtle)]">
                            {ref.sourceTitle && <span>Source: {ref.sourceTitle}</span>}
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--ai-accent-text)] hover:underline"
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

            {/* Consulted Sources */}
            {validSources.length > 0 && (
              <div
                className={`space-y-1.5 ${
                  validQuran.length > 0 || validHadith.length > 0
                    ? 'pt-3 border-t border-[var(--ai-border)]'
                    : ''
                }`}
              >
                <p className="text-[11.5px] font-semibold text-[var(--ai-text-muted)]">
                  Consulted Sources
                </p>
                <ul className="space-y-1.5">
                  {validSources.map((src, idx) => {
                    const safeUrl = extractSafeUrl(src);
                    return (
                      <li
                        key={src.sourceId || idx}
                        className="flex flex-wrap items-baseline justify-between gap-2 text-[12px] text-[var(--ai-text-muted)]"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--ai-accent-text)] hover:underline"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                        </span>
                        <span className="text-[11px] text-[var(--ai-text-subtle)] shrink-0">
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
