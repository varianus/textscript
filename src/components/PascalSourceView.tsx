import { useState } from 'react';
import { Copy, Check, Download, FileCode2 } from 'lucide-react';
import { PASCAL_SOURCE_FILES, type PascalSourceFile } from '../data/languageSpec';

export function PascalSourceView() {
  const [selectedFile, setSelectedFile] = useState<PascalSourceFile>(PASCAL_SOURCE_FILES[0]);
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadFile = (file: PascalSourceFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const lines = selectedFile.content.split('\n');

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            FreePascal Interpreter Source Code
          </h1>
          <p className="text-sm text-slate-600">
            Standard Object Pascal (<code className="font-mono text-slate-800">{'{$mode objfpc}{$H+}'}</code>) units stored in <code className="font-mono text-slate-800">/pascal/</code> with zero external dependencies.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleDownloadFile(selectedFile)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Download {selectedFile.filename}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* File List Sidebar */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden self-start">
          <div className="px-4 py-3 bg-slate-50/70">
            <h2 className="text-xs font-semibold text-slate-900">Project Units & Docs</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {PASCAL_SOURCE_FILES.map((file) => {
              const active = file.id === selectedFile.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedFile(file)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-slate-900">
                      <FileCode2 className={`w-3.5 h-3.5 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                      {file.filename}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">{file.lines} lines</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{file.role}</p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Code Viewer */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-mono font-semibold text-slate-900">{selectedFile.filename}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{lines.length} lines</span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Source'}
            </button>
          </div>

          <div className="overflow-auto max-h-[640px] bg-white font-mono text-xs leading-6">
            {lines.map((line, i) => (
              <div key={i} className="flex hover:bg-slate-50/70">
                <span className="w-12 shrink-0 px-3 text-right text-slate-400 border-r border-slate-200 bg-slate-50/40 select-none tabular-nums">
                  {i + 1}
                </span>
                <pre className="px-4 whitespace-pre text-slate-900">{line || ' '}</pre>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
