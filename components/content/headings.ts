export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface ScannedHeading {
  id: string;
  text: string;
  /** 1-6, the number of leading hashes */
  level: number;
  /** 1-based source line, matches the position react-markdown reports for the heading node */
  line: number;
}

/** Turns heading text into a URL-safe anchor id. Shared by the renderer and the table of contents. */
export function headingSlug(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'section';
}

/** Strips inline markdown that can appear inside a heading so the plain text matches what is rendered. */
function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\s+#+\s*$/, '')
    .trim();
}

/**
 * Scans markdown for ATX headings (h1-h6), skipping fenced code blocks, and gives each a unique id.
 * Ids are de-duplicated across the whole document in reading order, so the renderer and the
 * table of contents always agree on the anchor for a given heading.
 */
export function scanHeadings(source: string): ScannedHeading[] {
  const headings: ScannedHeading[] = [];
  const seen = new Map<string, number>();
  let fence: string | null = null;

  source.split(/\r?\n/).forEach((line, index) => {
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1].charAt(0);
      if (fence === null) fence = marker;
      else if (fence === marker) fence = null;
      return;
    }
    if (fence !== null) return;

    const match = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/.exec(line);
    if (!match) return;

    const text = stripInlineMarkdown(match[2]);
    if (!text) return;

    const base = headingSlug(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    headings.push({
      id: count === 0 ? base : `${base}-${count}`,
      text,
      level: match[1].length,
      line: index + 1,
    });
  });

  return headings;
}

/** The h2/h3 headings used to build the table of contents. */
export function extractHeadings(source: string): TocHeading[] {
  const toc: TocHeading[] = [];
  for (const heading of scanHeadings(source)) {
    if (heading.level === 2 || heading.level === 3) {
      toc.push({ id: heading.id, text: heading.text, level: heading.level });
    }
  }
  return toc;
}
