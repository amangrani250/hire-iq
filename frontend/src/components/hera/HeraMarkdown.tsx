import {
  Children,
  createContext,
  isValidElement,
  memo,
  useCallback,
  useContext,
  useDeferredValue,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeHighlight from 'rehype-highlight';
import { all } from 'lowlight';
import 'highlight.js/styles/github-dark.css';
import { Check, Copy } from 'lucide-react';
import { cn } from '../../lib/cn';

const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    'details',
    'summary',
    'kbd',
    'mark',
    'input',
  ],
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, 'hljs']],
    pre: [['className']],
    span: [['className']],
    div: [['className']],
    input: [['type', 'checkbox'], 'checked', 'disabled'],
    '*': [...(defaultSchema.attributes?.['*'] || []), 'className'],
  },
};

const BlockCodeContext = createContext(false);

const LANGUAGE_LABELS: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  jsx: 'JSX',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  py: 'Python',
  python: 'Python',
  java: 'Java',
  c: 'C',
  h: 'C header',
  cpp: 'C++',
  'c++': 'C++',
  cc: 'C++',
  cxx: 'C++',
  cs: 'C#',
  csharp: 'C#',
  go: 'Go',
  golang: 'Go',
  rust: 'Rust',
  rs: 'Rust',
  rb: 'Ruby',
  ruby: 'Ruby',
  php: 'PHP',
  swift: 'Swift',
  kotlin: 'Kotlin',
  kt: 'Kotlin',
  scala: 'Scala',
  dart: 'Dart',
  r: 'R',
  matlab: 'MATLAB',
  lua: 'Lua',
  haskell: 'Haskell',
  elixir: 'Elixir',
  erlang: 'Erlang',
  clojure: 'Clojure',
  groovy: 'Groovy',
  perl: 'Perl',
  objectivec: 'Objective-C',
  objc: 'Objective-C',
  sql: 'SQL',
  html: 'HTML',
  xml: 'XML',
  css: 'CSS',
  scss: 'SCSS',
  less: 'Less',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  toml: 'TOML',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  zsh: 'Zsh',
  powershell: 'PowerShell',
  ps1: 'PowerShell',
  dockerfile: 'Dockerfile',
  nginx: 'Nginx',
  markdown: 'Markdown',
  md: 'Markdown',
  text: 'Text',
  plaintext: 'Text',
  graphql: 'GraphQL',
  proto: 'Protobuf',
  asm: 'Assembly',
};

function languageLabel(language: string): string {
  if (!language) return 'Code';
  return LANGUAGE_LABELS[language.toLowerCase()] || language;
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const firstChild = Children.toArray(children)[0];
  const className =
    isValidElement(firstChild) &&
    typeof (firstChild.props as { className?: unknown }).className === 'string'
      ? ((firstChild.props as { className: string }).className as string)
      : '';
  const match = /language-([\w+#.-]+)/i.exec(className);
  const language = match?.[1]?.toLowerCase() || '';
  const label = languageLabel(language);

  const copy = useCallback(async () => {
    const text = preRef.current?.innerText || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        textarea.remove();
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }, []);

  return (
    <BlockCodeContext.Provider value>
      <div className="group/code my-3 overflow-hidden rounded-xl border border-white/10 bg-[#0b1120] shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-white/[0.025] px-3 py-1.5">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-300/80" />
            <span className="truncate font-mono text-[8.5px] uppercase tracking-[0.12em] text-white/45">
              {label}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void copy()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-1 text-[8.5px] font-medium text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white/80"
            aria-label={`Copy ${label} code`}
          >
            {copied ? <Check size={10} className="text-emerald-300" /> : <Copy size={10} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre
          ref={preRef}
          className="hera-code-scroll m-0 overflow-x-auto bg-transparent p-3 font-mono text-[11.5px] leading-[1.7]"
        >
          {children}
        </pre>
      </div>
    </BlockCodeContext.Provider>
  );
}

function InlineCode({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLElement> & { className?: string; children?: ReactNode }) {
  const isBlock = useContext(BlockCodeContext);
  if (isBlock) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  }
  return (
    <code
      className={cn(
        'rounded-md border border-white/[0.09] bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.9em] text-violet-200',
        className
      )}
      {...props}
    >
      {children}
    </code>
  );
}

const components: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ node: _node, className, children, ...props }) => (
    <InlineCode className={className} {...props}>
      {children}
    </InlineCode>
  ),
  h1: ({ children }) => (
    <h1 className="mb-2 mt-4 text-[17px] font-semibold tracking-[-0.02em] text-white first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-1.5 mt-4 text-[15.5px] font-semibold tracking-[-0.02em] text-white first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-3.5 text-[14px] font-semibold text-white/95 first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-1 mt-3 text-[13px] font-semibold text-white/90 first:mt-0">
      {children}
    </h4>
  ),
  h5: ({ children }) => (
    <h5 className="mb-1 mt-3 text-[12.5px] font-semibold text-white/85 first:mt-0">
      {children}
    </h5>
  ),
  h6: ({ children }) => (
    <h6 className="mb-1 mt-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-white/65 first:mt-0">
      {children}
    </h6>
  ),
  p: ({ children }) => (
    <p className="my-1.5 leading-[1.7] first:mt-0 last:mb-0">{children}</p>
  ),
  strong: ({ children }) => <strong className="font-semibold text-white/95">{children}</strong>,
  em: ({ children }) => <em className="italic text-white/80">{children}</em>,
  del: ({ children }) => <del className="text-white/40 line-through">{children}</del>,
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 marker:text-violet-300/80">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 marker:font-mono marker:text-[11px] marker:text-violet-300/80">
      {children}
    </ol>
  ),
  li: ({ node: _node, className, children, ...props }) => {
    const isTask = typeof className === 'string' && className.includes('task-list-item');
    return (
      <li
        className={cn('pl-0.5 leading-[1.65]', isTask && '-ml-5 list-none')}
        {...props}
      >
        {children}
      </li>
    );
  },
  blockquote: ({ children }) => (
    <blockquote className="my-2.5 border-l-2 border-violet-400/50 pl-3 text-white/55 italic">
      {children}
    </blockquote>
  ),
  a: ({ node: _node, href, children, ...props }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="font-medium text-violet-300 underline decoration-violet-400/40 underline-offset-2 transition-colors hover:text-violet-200"
      {...props}
    >
      {children}
    </a>
  ),
  hr: () => <hr className="my-3.5 border-white/[0.09]" />,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full border-collapse text-left text-[11.5px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-white/[0.045]">{children}</thead>,
  th: ({ children }) => (
    <th className="border-b border-white/10 px-2.5 py-1.5 font-semibold text-white/85">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-white/[0.06] px-2.5 py-1.5 align-top text-white/65">
      {children}
    </td>
  ),
  tr: ({ children }) => (
    <tr className="[&:last-child_td]:border-b-0">{children}</tr>
  ),
  img: ({ src, alt, title }) => (
    <img
      src={typeof src === 'string' ? src : undefined}
      alt={alt || ''}
      title={title}
      loading="lazy"
      className="my-2 max-w-full rounded-lg border border-white/10"
    />
  ),
  input: ({ node: _node, ...props }) => (
    <input
      {...props}
      disabled
      className="mr-1.5 h-3 w-3 accent-violet-500"
    />
  ),
  kbd: ({ children }) => (
    <kbd className="rounded border border-white/15 bg-white/[0.06] px-1 py-0.5 font-mono text-[10px] text-white/70">
      {children}
    </kbd>
  ),
  mark: ({ children }) => (
    <mark className="rounded bg-violet-400/20 px-0.5 text-white/90">{children}</mark>
  ),
  details: ({ children }) => (
    <details className="my-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
      {children}
    </details>
  ),
  summary: ({ children }) => (
    <summary className="cursor-pointer text-[12px] font-medium text-white/75">
      {children}
    </summary>
  ),
  sup: ({ children }) => <sup className="text-[0.7em]">{children}</sup>,
  sub: ({ children }) => <sub className="text-[0.7em]">{children}</sub>,
};

export interface HeraMarkdownProps {
  text: string;
  className?: string;
  streaming?: boolean;
}

export const HeraMarkdown = memo(function HeraMarkdown({
  text,
  className,
  streaming: _streaming,
}: HeraMarkdownProps) {
  const deferred = useDeferredValue(text);

  return (
    <div
      className={cn(
        'hera-markdown min-w-0 text-[13px] leading-relaxed text-white/80',
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        rehypePlugins={[
          rehypeRaw,
          [rehypeSanitize, sanitizeSchema],
          [
            rehypeHighlight,
            {
              languages: all,
              detect: true,
              ignoreMissing: true,
            },
          ],
        ]}
        components={components}
      >
        {deferred}
      </ReactMarkdown>
    </div>
  );
});

export function markdownToPlainText(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' code example ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-+*]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default HeraMarkdown;
