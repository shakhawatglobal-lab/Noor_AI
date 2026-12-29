import React from 'react';

interface MarkdownMessageProps {
  content: string;
  isStreaming?: boolean;
}

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isPrimarilyArabic(text: string): boolean {
  const arabicMatches = text.match(/[\u0600-\u06FF]/g) ?? [];
  const latinMatches = text.match(/[A-Za-z]/g) ?? [];
  const bengaliMatches = text.match(/[\u0980-\u09FF]/g) ?? [];
  const arabicCount = arabicMatches.length;
  return arabicCount >= 6 && arabicCount > latinMatches.length + bengaliMatches.length;
}

function isPrimarilyBengali(text: string): boolean {
  const bengaliMatches = text.match(/[\u0980-\u09FF]/g) ?? [];
  const latinMatches = text.match(/[A-Za-z]/g) ?? [];
  const arabicMatches = text.match(/[\u0600-\u06FF]/g) ?? [];
  return bengaliMatches.length >= 4 && bengaliMatches.length >= latinMatches.length && bengaliMatches.length >= arabicMatches.length;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern =
    /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|~~([^~]+)~~|`([^`]+)`|\*([^*\n]+)\*|(https?:\/\/[^\s<>"')]+))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${tokenIdx++}`;
    if (match[2] && match[3] && isSafeExternalUrl(match[3])) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--ai-accent-text)] underline underline-offset-2 decoration-current/40 hover:decoration-current break-words"
        >
          {match[2]}
        </a>
      );
    } else if (match[4] || match[5]) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--ai-text)]">
          {match[4] ?? match[5]}
        </strong>
      );
    } else if (match[6]) {
      nodes.push(
        <del key={key} className="opacity-70">
          {match[6]}
        </del>
      );
    } else if (match[7]) {
      nodes.push(
        <code
          key={key}
          className="rounded-md bg-[var(--ai-surface-muted)] px-1.5 py-0.5 font-mono text-[0.86em] text-[var(--ai-heading)]"
        >
          {match[7]}
        </code>
      );
    } else if (match[8]) {
      nodes.push(
        <em key={key} className="italic">
          {match[8]}
        </em>
      );
    } else if (match[9] && isSafeExternalUrl(match[9])) {
      const cleanUrl = match[9].replace(/[.,;:!?]+$/, '');
      const trailing = match[9].slice(cleanUrl.length);
      nodes.push(
        <React.Fragment key={key}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--ai-accent-text)] underline underline-offset-2 decoration-current/40 hover:decoration-current break-all"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    } else {
      nodes.push(match[0]);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function parseMarkdownBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        cur.startsWith('>') ||
        /^(#{1,4})\s+/.test(cur) ||
        /^[-*•]\s+/.test(cur) ||
        /^\d+[.)]\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        (cur.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
  }

  return blocks;
}

export function MarkdownMessage({ content, isStreaming = false }: MarkdownMessageProps) {
  const blocks = React.useMemo(() => parseMarkdownBlocks(content), [content]);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3.5 text-[15.5px] leading-[1.72] text-[var(--ai-text)] break-words">
      {blocks.map((block, idx) => {
        const isLast = idx === blocks.length - 1;
        const cursor =
          isStreaming && isLast ? (
            <span
              aria-hidden="true"
              className="inline-block w-[3px] h-[1.05em] ms-1 align-[-0.15em] rounded-full bg-[var(--ai-accent)] qalb-thinking-dot"
            />
          ) : null;

        if (block.type === 'hr') {
          return (
            <hr
              key={idx}
              className="my-4 border-t border-[var(--ai-border)]"
            />
          );
        }

        if (block.type === 'heading') {
          const arabic = isPrimarilyArabic(block.text);
          const bengali = !arabic && isPrimarilyBengali(block.text);
          const sizeClass =
            block.level === 1
              ? 'text-[18px] font-semibold'
              : block.level === 2
                ? 'text-[16.5px] font-semibold'
                : 'text-[15.5px] font-semibold';
          return (
            <h3
              key={idx}
              dir={arabic ? 'rtl' : 'auto'}
              className={`pt-2 text-[var(--ai-heading)] tracking-tight ${sizeClass} ${
                arabic ? 'font-arabic text-xl text-right' : bengali ? 'font-bengali' : ''
              }`}
            >
              {renderInline(block.text, `h-${idx}`)}
              {cursor}
            </h3>
          );
        }

        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl border border-[var(--ai-border)] bg-[var(--ai-surface-muted)] px-4 py-3 text-[13px] leading-relaxed font-mono text-[var(--ai-text)]"
            >
              <code>
                {block.code}
                {cursor}
              </code>
            </pre>
          );
        }

        if (block.type === 'blockquote') {
          const joined = block.lines.join('\n');
          const arabic = isPrimarilyArabic(joined);
          const bengali = !arabic && isPrimarilyBengali(joined);
          return (
            <blockquote
              key={idx}
              dir={arabic ? 'rtl' : 'auto'}
              className={`rounded-2xl border border-[var(--ai-border)] bg-[var(--ai-surface-muted)] px-4 py-3 text-[var(--ai-text)] whitespace-pre-line ${
                arabic
                  ? 'font-arabic text-[1.28rem] leading-[2.05] text-right'
                  : bengali
                    ? 'font-bengali text-[15px] leading-[1.82]'
                    : 'text-[15px] leading-[1.72]'
              }`}
            >
              {renderInline(joined, `bq-${idx}`)}
              {cursor}
            </blockquote>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul
              key={idx}
              dir="auto"
              className="list-disc ps-5 space-y-2 marker:text-[var(--ai-accent-text)]"
            >
              {block.items.map((item, itemIdx) => {
                const arabic = isPrimarilyArabic(item);
                const bengali = !arabic && isPrimarilyBengali(item);
                const isLastItem = isLast && itemIdx === block.items.length - 1;
                return (
                  <li
                    key={itemIdx}
                    dir={arabic ? 'rtl' : 'auto'}
                    className={
                      arabic
                        ? 'font-arabic text-[1.2rem] leading-[1.95]'
                        : bengali
                          ? 'font-bengali leading-[1.82]'
                          : ''
                    }
                  >
                    {renderInline(item, `ul-${idx}-${itemIdx}`)}
                    {isLastItem ? cursor : null}
                  </li>
                );
              })}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol
              key={idx}
              dir="auto"
              className="list-decimal ps-5 space-y-2 marker:font-semibold marker:text-[var(--ai-accent-text)]"
            >
              {block.items.map((item, itemIdx) => {
                const arabic = isPrimarilyArabic(item);
                const bengali = !arabic && isPrimarilyBengali(item);
                const isLastItem = isLast && itemIdx === block.items.length - 1;
                return (
                  <li
                    key={itemIdx}
                    dir={arabic ? 'rtl' : 'auto'}
                    className={
                      arabic
                        ? 'font-arabic text-[1.2rem] leading-[1.95]'
                        : bengali
                          ? 'font-bengali leading-[1.82]'
                          : ''
                    }
                  >
                    {renderInline(item, `ol-${idx}-${itemIdx}`)}
                    {isLastItem ? cursor : null}
                  </li>
                );
              })}
            </ol>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-xl border border-[var(--ai-border)] bg-[var(--ai-surface)]"
            >
              <table className="w-full text-[13.5px] text-start border-collapse">
                <thead className="bg-[var(--ai-surface-muted)] text-[var(--ai-heading)]">
                  <tr>
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3.5 py-2.5 text-start font-semibold border-b border-[var(--ai-border)] whitespace-nowrap"
                      >
                        {renderInline(header, `th-${idx}-${hIdx}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ai-border)]">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-3.5 py-2.5 align-top leading-relaxed text-[var(--ai-text)] tabular-nums"
                        >
                          {renderInline(cell, `td-${idx}-${rIdx}-${cIdx}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        const arabic = isPrimarilyArabic(block.text);
        const bengali = !arabic && isPrimarilyBengali(block.text);
        return (
          <p
            key={idx}
            dir={arabic ? 'rtl' : 'auto'}
            className={`whitespace-pre-line ${
              arabic
                ? 'font-arabic text-[1.32rem] leading-[2.05] text-right'
                : bengali
                  ? 'font-bengali leading-[1.82]'
                  : ''
            }`}
          >
            {renderInline(block.text, `p-${idx}`)}
            {cursor}
          </p>
        );
      })}
    </div>
  );
}
