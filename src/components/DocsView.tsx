import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BUILTIN_SYMBOLS, DOC_COMMANDS, type DocCommand } from '../data/languageSpec';

const CATEGORIES: Array<'All' | DocCommand['category']> = [
  'All',
  'Whole-Text Movement',
  'Current-Row Movement',
  'Text & Char Editing',
  'Find & Replace',
  'Control Flow & Variables',
];

export function DocsView() {
  const [category, setCategory] = useState<'All' | DocCommand['category']>('All');
  const [query, setQuery] = useState<string>('');

  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DOC_COMMANDS.filter((cmd) => {
      const matchesCategory = category === 'All' || cmd.category === category;
      const matchesQuery =
        q === '' ||
        cmd.syntax.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        (cmd.aliases && cmd.aliases.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [category, query]);

  return (
    <section className="space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          TextScript Language Reference
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Complete specification for cursor navigation, character and line editing, find/replace operations, loops, conditionals, and built-in buffer inspection symbols.
        </p>
      </div>

      {/* Execution Model Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">01. 1-Based Cursor Geometry</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Lines run from <code className="font-mono text-slate-800">1..LINE_COUNT</code>. Columns run from{' '}
            <code className="font-mono text-slate-800">1..LINE_LEN + 1</code>, where{' '}
            <code className="font-mono text-slate-800">LINE_LEN + 1</code> sits just past the last character. Movement clamps automatically.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">02. Lexical & Type Rules</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Keywords and identifiers are case-insensitive. Supports <code className="font-mono text-slate-800">Int64</code>,{' '}
            <code className="font-mono text-slate-800">String</code> (with <code className="font-mono">\n</code>, <code className="font-mono">\t</code> escapes), and{' '}
            <code className="font-mono text-slate-800">Boolean</code>. Comments begin with <code className="font-mono">#</code> or <code className="font-mono">//</code>.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">03. Loop & Branch Safety</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Supports <code className="font-mono text-slate-800">IF/ELSEIF/ELSE</code>, <code className="font-mono">WHILE</code>,{' '}
            <code className="font-mono">FOR</code>, <code className="font-mono">REPEAT</code>, <code className="font-mono">FOREACH_LINE</code>,{' '}
            <code className="font-mono">BREAK</code>, and <code className="font-mono">CONTINUE</code> with an execution step guard.
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter commands or keywords..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Command Reference Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Command Syntax</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Behavior</th>
                <th className="px-4 py-3 font-semibold">Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCommands.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    No commands match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredCommands.map((cmd) => (
                  <tr key={cmd.syntax} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                      <div>{cmd.syntax}</div>
                      {cmd.aliases && (
                        <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                          Aliases: {cmd.aliases}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{cmd.category}</td>
                    <td className="px-4 py-3 text-slate-700 leading-relaxed max-w-md">{cmd.description}</td>
                    <td className="px-4 py-3 font-mono text-blue-700 whitespace-nowrap">{cmd.example}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Built-in Variables & Functions */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Built-in State Variables & Functions</h2>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Symbol</th>
                  <th className="px-4 py-2.5 font-semibold">Return Type</th>
                  <th className="px-4 py-2.5 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {BUILTIN_SYMBOLS.map((sym) => (
                  <tr key={sym.name} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {sym.name}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{sym.type}</td>
                    <td className="px-4 py-2.5 text-slate-700">{sym.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
