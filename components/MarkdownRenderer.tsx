import React, { useState, useEffect } from 'react';
import { CopyIcon } from './icons/CopyIcon';

const CodeBlock: React.FC<{ code: string; lang: string }> = ({ code, lang }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
  };

  const highlightedCode = code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
    .replace(
      /\b(const|let|var|function|return|import|export|from|if|else|for|while|new|async|await|class|extends|super|true|false|null|import|from|export|default|const|let|var|function|return|if|else|for|while|switch|case|break|continue|do|try|catch|finally|throw|typeof|instanceof|in|delete|void|with|this|super|new|async|await|of|yield|debugger)\b/g,
      '<span class="text-purple-400">$1</span>'
    ).replace(
      /(\[|\]|\{|\}|\(|\))/g,
      '<span class="text-cyan-400">$1</span>'
    ).replace(
      /('|"`)(.*?)\1/g,
      '<span class="text-green-400">$1$2$1</span>'
    ).replace(
       /(\/\/.*|\/\*[\s\S]*?\*\/)/g,
      '<span class="text-slate-500 italic">$1</span>'
    ).replace(
       /\b(\d+)\b/g,
      '<span class="text-amber-400">$1</span>'
    );

  return (
    <div className="bg-[#282c34] dark:bg-slate-900 text-white rounded-lg my-2 relative text-sm font-mono border border-slate-700">
      <div className="flex justify-between items-center px-4 py-1.5 bg-slate-900/50 rounded-t-lg border-b border-slate-700">
        <span className="text-xs text-slate-400">{lang || 'code'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors p-1 rounded-md hover:bg-slate-700"
        >
          <CopyIcon className="w-4 h-4" />
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto">
        <code dangerouslySetInnerHTML={{ __html: highlightedCode }} />
      </pre>
    </div>
  );
};

const parseInlineMarkdown = (text: string): React.ReactNode => {
    const parts = text.split(/(\*\*(?:[^*]+?)\*\*|\*(?:[^*]+?)\*|__(?:[^_]+?)__|_(?:[^_]+?)_|~~(?:[^~]+?)~~|`(?:[^`]+?)`|\[(?:[^\]]+?)\]\((?:[^)]+?)\))/g);

    return parts.map((part, index) => {
        if (!part) return null;
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
            return <em key={index}>{part.slice(1, -1)}</em>;
        }
        if (part.startsWith('~~') && part.endsWith('~~')) {
            return <s key={index}>{part.slice(2, -2)}</s>;
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return <code key={index} className="bg-[rgb(var(--secondary))] text-[#c7254e] dark:text-rose-400 font-mono text-xs rounded px-1 py-0.5">{part.slice(1, -1)}</code>;
        }
        const linkMatch = part.match(/^\[(.*?)\]\((.*?)\)$/);
        if (linkMatch) {
            return <a href={linkMatch[2]} key={index} target="_blank" rel="noopener noreferrer" className="text-sky-600 dark:text-sky-400 hover:underline">{linkMatch[1]}</a>;
        }
        return part;
    });
};

export const MarkdownRenderer: React.FC<{ text: string }> = ({ text }) => {
  const blocks = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="prose prose-sm max-w-none text-[rgb(var(--foreground))] dark:prose-invert px-3 py-1 space-y-4">
      {blocks.map((block, index) => {
        if (!block) return null;
        if (block.startsWith('```')) {
          const codeMatch = block.match(/^```(\w*)\n?([\s\S]*?)```$/);
          const lang = codeMatch ? codeMatch[1] : '';
          const codeContent = codeMatch ? codeMatch[2] : '';
          return <CodeBlock key={index} code={codeContent.trim()} lang={lang} />;
        }
        
        const lines = block.trim().split('\n');
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];
        let listType: 'ul' | 'ol' | null = null;

        const flushList = () => {
            if (listItems.length > 0) {
                const ListTag = listType as 'ul' | 'ol';
                elements.push(
                    <ListTag key={`list-${elements.length}`} className={`${ListTag === 'ul' ? 'list-disc' : 'list-decimal'} pl-5`}>
                        {listItems.map((item, i) => <li key={i}>{parseInlineMarkdown(item)}</li>)}
                    </ListTag>
                );
                listItems = [];
                listType = null;
            }
        };

        lines.forEach(line => {
            if (line.match(/^#{1,3}\s/)) {
                flushList();
                const level = line.match(/^#+/)![0].length;
                const content = line.replace(/^#+\s/, '');
                const Tag = `h${level + 2}` as keyof JSX.IntrinsicElements;
                elements.push(<Tag key={`h-${elements.length}`} className="font-bold mt-2 mb-1">{parseInlineMarkdown(content)}</Tag>);
                return;
            }
            if (line.match(/^\s*[-*+]\s/)) {
                if (listType !== 'ul') flushList();
                listType = 'ul';
                listItems.push(line.replace(/^\s*[-*+]\s/, ''));
                return;
            }
            if (line.match(/^\s*\d+\.\s/)) {
                if (listType !== 'ol') flushList();
                listType = 'ol';
                listItems.push(line.replace(/^\s*\d+\.\s/, ''));
                return;
            }
            if (line.match(/^>\s/)) {
                flushList();
                elements.push(<blockquote key={`bq-${elements.length}`} className="border-l-4 border-slate-300 dark:border-slate-600 pl-4 text-slate-600 dark:text-slate-400 italic">{parseInlineMarkdown(line.replace(/^>\s/, ''))}</blockquote>);
                return;
            }

            flushList();
            if (line.trim()) {
                 elements.push(<p key={`p-${elements.length}`}>{parseInlineMarkdown(line)}</p>);
            }
        });

        flushList();
        
        return <div key={index}>{elements}</div>;
      })}
    </div>
  );
};