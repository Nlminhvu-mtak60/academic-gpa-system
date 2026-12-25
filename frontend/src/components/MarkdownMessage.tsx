import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// Styling for advisor replies. Raw HTML is not rendered (react-markdown default), so model output stays safe.
const components: Components = {
  h1: ({ children }) => <h4 className="text-base font-black text-indigo-700 dark:text-brand-400 mt-4 mb-2 first:mt-0 border-b border-gray-100 dark:border-gray-800 pb-1">{children}</h4>,
  h2: ({ children }) => <h4 className="text-base font-black text-indigo-700 dark:text-brand-400 mt-4 mb-2 first:mt-0 border-b border-gray-100 dark:border-gray-800 pb-1">{children}</h4>,
  h3: ({ children }) => <h4 className="text-base font-black text-indigo-700 dark:text-brand-400 mt-4 mb-2 first:mt-0 border-b border-gray-100 dark:border-gray-800 pb-1">{children}</h4>,
  h4: ({ children }) => <h5 className="text-sm font-bold text-gray-900 dark:text-white mt-3 mb-1.5">{children}</h5>,
  p: ({ children }) => <p className="text-sm text-gray-700 dark:text-gray-300 my-1.5 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
  li: ({ children }) => <li className="text-sm text-gray-700 dark:text-gray-300 ml-1 leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-extrabold text-gray-900 dark:text-white">{children}</strong>,
  a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-brand-400 underline">{children}</a>,
  code: ({ children }) => <code className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[0.8rem] font-mono">{children}</code>,
  table: ({ children }) => (
    <div className="overflow-x-auto my-2">
      <table className="min-w-full text-xs border border-gray-200 dark:border-gray-800">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="px-2 py-1 border border-gray-200 dark:border-gray-800 bg-gray-100 dark:bg-gray-900 font-bold text-left">{children}</th>,
  td: ({ children }) => <td className="px-2 py-1 border border-gray-200 dark:border-gray-800">{children}</td>,
};

export const MarkdownMessage: React.FC<{ content: string }> = ({ content }) => (
  <div className="space-y-1 [&_.katex-display]:my-2 [&_.katex-display]:overflow-x-auto">
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={components}>
      {content}
    </ReactMarkdown>
  </div>
);

export default MarkdownMessage;
