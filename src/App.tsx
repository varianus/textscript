import { useState } from 'react';
import { SandboxView } from './components/SandboxView';
import { DocsView } from './components/DocsView';
import { PascalSourceView } from './components/PascalSourceView';
import { CliGuideView } from './components/CliGuideView';
import { PASCAL_SOURCE_FILES } from './data/languageSpec';

type ActiveSection = 'sandbox' | 'docs' | 'source' | 'cli';

const NAV_ITEMS: { id: ActiveSection; label: string }[] = [
  { id: 'sandbox', label: 'Sandbox' },
  { id: 'docs', label: 'Language Docs' },
  { id: 'source', label: 'Pascal Source' },
  { id: 'cli', label: 'CLI Guide' },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('sandbox');

  const handleDownloadBundle = () => {
    const chunks = [
      '#!/usr/bin/env sh',
      'set -eu',
      'mkdir -p textscript-fpc',
      'cd textscript-fpc',
      '',
    ];
    for (const file of PASCAL_SOURCE_FILES) {
      chunks.push(`cat <<'__TEXTSCRIPT_EOF__' > "${file.filename}"`);
      chunks.push(file.content.replace(/\r\n/g, '\n'));
      chunks.push('__TEXTSCRIPT_EOF__');
      chunks.push('');
    }
    chunks.push('echo "Extracted FreePascal TextScript files into $(pwd). Run: make"');

    const blob = new Blob([chunks.join('\n')], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'textscript-fpc-bundle.sh';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('sandbox')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            TextScript
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-6 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-slate-900 border-blue-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Download Pascal Kit
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-6 py-8">
        {activeSection === 'sandbox' && <SandboxView />}
        {activeSection === 'docs' && <DocsView />}
        {activeSection === 'source' && <PascalSourceView />}
        {activeSection === 'cli' && <CliGuideView />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>TextScript FreePascal Interpreter &amp; CLI Workbench</span>
          <span>Source units located in /pascal/</span>
        </div>
      </footer>
    </div>
  );
}
