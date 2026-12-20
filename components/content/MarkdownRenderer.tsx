import Link from 'next/link';
import { isValidElement, type ComponentPropsWithoutRef, type ElementType, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ExternalLink, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { headingSlug, scanHeadings } from './headings';

interface MarkdownNode {
  position?: { start?: { line?: number } };
}

type MdProps<T extends ElementType> = ComponentPropsWithoutRef<T> & { node?: MarkdownNode };

/** Drops the `node` prop react-markdown passes to every component so it never reaches the DOM. */
function clean<T extends { node?: unknown }>(props: T): Omit<T, 'node'> {
  const rest: Partial<T> = { ...props };
  delete rest.node;
  return rest as Omit<T, 'node'>;
}

function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return '';
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

const HEADING_STYLES: Record<HeadingTag, string> = {
  h1: 'mb-5 mt-12 text-3xl sm:text-4xl',
  h2: 'mb-4 mt-12 text-2xl sm:text-3xl',
  h3: 'mb-3 mt-9 text-xl sm:text-2xl',
  h4: 'mb-2 mt-7 text-lg',
  h5: 'mb-2 mt-6 text-base',
  h6: 'mb-2 mt-6 text-sm uppercase tracking-wider text-muted',
};

const LINK_BASE =
  'rounded-sm font-medium text-accent underline decoration-accent/40 underline-offset-4 transition-colors duration-150 hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60';

function createHeading(tag: HeadingTag, lineToId: Map<number, string>) {
  const Tag = tag;
  return function MarkdownHeading(props: MdProps<'h2'>) {
    const { children, className, id: givenId } = clean(props);

    // remark-gfm renders a visually hidden "Footnotes" heading with its own id; leave it alone.
    if (className?.split(' ').includes('sr-only')) {
      return (
        <Tag id={givenId} className={className}>
          {children}
        </Tag>
      );
    }

    const line = props.node?.position?.start?.line;
    const id = givenId ?? (line !== undefined ? lineToId.get(line) : undefined) ?? headingSlug(nodeText(children));
    const label = nodeText(children);

    return (
      <Tag
        id={id}
        className={cn(
          'group scroll-mt-24 text-balance font-display font-semibold tracking-tight text-foreground first:mt-0',
          HEADING_STYLES[tag],
        )}
      >
        {children}
        <a
          href={`#${id}`}
          aria-label={label ? `Link to section: ${label}` : 'Link to this section'}
          className="ml-2 inline-flex translate-y-px items-center rounded text-muted opacity-0 transition-opacity duration-150 hover:text-accent focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 group-hover:opacity-100 [@media(hover:none)]:hidden"
        >
          <Link2 className="h-4 w-4" aria-hidden="true" />
        </a>
      </Tag>
    );
  };
}

function MarkdownLink(props: MdProps<'a'>) {
  const { href, children, className } = clean(props);
  if (!href) return <span>{children}</span>;

  if (/^https?:\/\//i.test(href) || href.startsWith('//')) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cn(LINK_BASE, className)}>
        {children}
        <ExternalLink className="ml-1 inline h-3.5 w-3.5 align-[-1px]" aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  if (href.startsWith('#') || /^(mailto|tel):/i.test(href)) {
    return (
      <a href={href} className={cn(LINK_BASE, className)}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={cn(LINK_BASE, className)}>
      {children}
    </Link>
  );
}

function buildComponents(lineToId: Map<number, string>): Components {
  return {
    h1: createHeading('h1', lineToId),
    h2: createHeading('h2', lineToId),
    h3: createHeading('h3', lineToId),
    h4: createHeading('h4', lineToId),
    h5: createHeading('h5', lineToId),
    h6: createHeading('h6', lineToId),
    p: (props: MdProps<'p'>) => <p {...clean(props)} className="my-5 text-pretty" />,
    a: MarkdownLink,
    strong: (props: MdProps<'strong'>) => <strong {...clean(props)} className="font-semibold text-foreground" />,
    em: (props: MdProps<'em'>) => <em {...clean(props)} className="italic" />,
    del: (props: MdProps<'del'>) => <del {...clean(props)} className="text-muted" />,
    hr: (props: MdProps<'hr'>) => <hr {...clean(props)} className="my-10 border-0 border-t border-border" />,
    ul: (props: MdProps<'ul'>) => {
      const rest = clean(props);
      const isTaskList = rest.className?.includes('contains-task-list') ?? false;
      return (
        <ul
          {...rest}
          className={cn(
            'my-5 space-y-2 [&_ol]:my-2 [&_ul]:my-2',
            isTaskList ? 'list-none pl-0' : 'list-disc pl-6 marker:text-primary/70',
          )}
        />
      );
    },
    ol: (props: MdProps<'ol'>) => (
      <ol
        {...clean(props)}
        className="my-5 list-decimal space-y-2 pl-6 marker:font-medium marker:text-muted [&_ol]:my-2 [&_ul]:my-2"
      />
    ),
    li: (props: MdProps<'li'>) => <li {...clean(props)} className="pl-1 text-pretty" />,
    input: (props: MdProps<'input'>) => (
      <input {...clean(props)} className="mr-2 h-4 w-4 translate-y-0.5 accent-primary" />
    ),
    blockquote: (props: MdProps<'blockquote'>) => (
      <blockquote
        {...clean(props)}
        className="my-6 rounded-r-xl border-l-4 border-primary/70 bg-surface px-5 py-3 text-muted [&>p]:my-2"
      />
    ),
    pre: (props: MdProps<'pre'>) => (
      <pre
        {...clean(props)}
        tabIndex={0}
        className="my-6 overflow-x-auto rounded-xl border border-border bg-surface-2 p-4 text-sm leading-6 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 [&>code]:rounded-none [&>code]:border-0 [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-[inherit]"
      />
    ),
    code: (props: MdProps<'code'>) => (
      <code
        {...clean(props)}
        className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[0.875em] text-accent"
      />
    ),
    img: (props: MdProps<'img'>) => {
      const { src, alt } = clean(props);
      if (typeof src !== 'string' || src === '') return null;
      return (
        // Plain <img>: the site is a static export without image optimisation.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt ?? ''}
          loading="lazy"
          decoding="async"
          className="my-6 block h-auto max-w-full rounded-xl border border-border"
        />
      );
    },
    table: (props: MdProps<'table'>) => (
      <div
        role="region"
        aria-label="Scrollable table"
        tabIndex={0}
        className="my-6 overflow-x-auto rounded-xl border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        <table {...clean(props)} className="w-full min-w-[32rem] border-collapse text-left text-sm" />
      </div>
    ),
    thead: (props: MdProps<'thead'>) => <thead {...clean(props)} className="bg-surface-2" />,
    tr: (props: MdProps<'tr'>) => <tr {...clean(props)} className="border-t border-border first:border-t-0" />,
    th: (props: MdProps<'th'>) => (
      <th {...clean(props)} className="whitespace-nowrap px-4 py-3 font-semibold text-foreground" />
    ),
    td: (props: MdProps<'td'>) => <td {...clean(props)} className="px-4 py-3 align-top text-foreground/90" />,
  };
}

export function MarkdownRenderer({ source, className }: { source: string; className?: string }) {
  const lineToId = new Map<number, string>();
  for (const heading of scanHeadings(source)) lineToId.set(heading.line, heading.id);

  return (
    <div
      className={cn(
        'max-w-[70ch] break-words text-base leading-7 text-foreground/90 sm:text-[1.0625rem] sm:leading-8',
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={buildComponents(lineToId)}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
