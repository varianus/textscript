import { useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';

const CLI_FLAGS = [
  { flag: '-o, --output <file>', desc: 'Write modified text buffer to <file> instead of stdout.' },
  { flag: '-i, --in-place', desc: 'Overwrite the input text file in-place after script completion.' },
  { flag: '-e, --exec <script>', desc: 'Execute an inline TextScript string directly from the command line.' },
  { flag: '--dry-run', desc: 'Execute script and emit PRINT / error diagnostics without writing output.' },
  { flag: '--trace', desc: 'Log every executed statement, script line, and buffer cursor (L:C) to stderr.' },
  { flag: '--max-steps <n>', desc: 'Override infinite-loop guard limit (-1 for no limit; default: 1,000,000 steps).' },
  { flag: '-v, --version', desc: 'Print version string and exit with code 0.' },
  { flag: '-h, --help', desc: 'Display CLI usage summary and exit with code 0.' },
];

const EXIT_CODES = [
  { code: '0', meaning: 'Script parsed and executed cleanly.' },
  { code: '1', meaning: 'Invalid CLI flags, missing arguments, or general file I/O error.' },
  { code: '2', meaning: 'Script file or input text file does not exist.' },
  { code: '3', meaning: 'Lexer error (unterminated string literal, invalid character).' },
  { code: '4', meaning: 'Parser syntax error (missing ENDIF / ENDWHILE / malformed expression).' },
  { code: '5', meaning: 'Runtime error (undefined variable, division by zero, step limit exceeded).' },
];

export function CliGuideView() {
  const [mode, setMode] = useState<'file' | 'inline'>('file');
  const [outputMode, setOutputMode] = useState<'stdout' | 'inplace' | 'file'>('stdout');
  const [trace, setTrace] = useState<boolean>(false);
  const [dryRun, setDryRun] = useState<boolean>(false);
  const [scriptArg, setScriptArg] = useState<string>('examples/normalize_log.tsl');
  const [inlineArg, setInlineArg] = useState<string>('REPLACE_ALL "TODO", "DONE"');
  const [inputArg, setInputArg] = useState<string>('notes.txt');
  const [outFileArg, setOutFileArg] = useState<string>('notes_clean.txt');
  const [copied, setCopied] = useState<boolean>(false);

  const builtCommand = [
    './textscript',
    trace ? '--trace' : '',
    dryRun ? '--dry-run' : '',
    outputMode === 'inplace' ? '-i' : outputMode === 'file' ? `-o ${outFileArg || 'out.txt'}` : '',
    mode === 'inline' ? `-e '${inlineArg}'` : scriptArg || 'script.tsl',
    inputArg || 'input.txt',
  ]
    .filter(Boolean)
    .join(' ');

  const handleCopy = async () => {
    await navigator.clipboard.writeText(builtCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          FreePascal CLI Compilation & Usage
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Compile <code className="font-mono text-slate-800">textscript.pas</code> into a standalone native binary with FreePascal (<code className="font-mono text-slate-800">fpc</code>) and run automated edits from any shell pipeline.
        </p>
      </div>

      {/* Build & Interactive Command Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">01. Compile with FreePascal</h2>
          <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-lg font-mono text-xs leading-6 overflow-x-auto">
{`cd pascal
fpc -O2 -Mobjfpc -Sh textscript.pas

# Or using the included Makefile:
make
make test`}
          </pre>
          <p className="text-xs text-slate-600 leading-relaxed">
            Requires only the standard FreePascal compiler and RTL (<code className="font-mono">SysUtils</code>, <code className="font-mono">Classes</code>, <code className="font-mono">StrUtils</code>). Produces a single native executable <code className="font-mono">./textscript</code>.
          </p>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">02. Interactive CLI Command Builder</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <span className="font-medium text-slate-700 block">Script Source</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setMode('file')}
                  className={`flex-1 py-1.5 px-2 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                    mode === 'file' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Script File
                </button>
                <button
                  type="button"
                  onClick={() => setMode('inline')}
                  className={`flex-1 py-1.5 px-2 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                    mode === 'inline' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Inline (-e)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="font-medium text-slate-700 block">Output Target</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                {(['stdout', 'inplace', 'file'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setOutputMode(m)}
                    className={`flex-1 py-1.5 px-2 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                      outputMode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {m === 'stdout' ? 'Stdout' : m === 'inplace' ? 'In-Place' : 'File (-o)'}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'file' ? (
              <label className="space-y-1">
                <span className="font-medium text-slate-700 block">Script File Path</span>
                <input
                  type="text"
                  value={scriptArg}
                  onChange={(e) => setScriptArg(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </label>
            ) : (
              <label className="space-y-1">
                <span className="font-medium text-slate-700 block">Inline Script</span>
                <input
                  type="text"
                  value={inlineArg}
                  onChange={(e) => setInlineArg(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </label>
            )}

            <label className="space-y-1">
              <span className="font-medium text-slate-700 block">Input Text File</span>
              <input
                type="text"
                value={inputArg}
                onChange={(e) => setInputArg(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </label>

            {outputMode === 'file' && (
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700 block">Output File Path</span>
                <input
                  type="text"
                  value={outFileArg}
                  onChange={(e) => setOutFileArg(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={trace}
                onChange={(e) => setTrace(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              Enable <code className="font-mono">--trace</code>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={dryRun}
                onChange={(e) => setDryRun(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              Enable <code className="font-mono">--dry-run</code>
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-900 text-slate-100 rounded-lg">
            <div className="flex items-center gap-2.5 overflow-x-auto">
              <Terminal className="w-4 h-4 text-slate-400 shrink-0" />
              <code className="font-mono text-xs whitespace-nowrap">{builtCommand}</code>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 rounded hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>

      {/* CLI Options & Exit Codes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">CLI Flags & Options</h2>
          </div>
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-slate-200">
              {CLI_FLAGS.map((item) => (
                <tr key={item.flag}>
                  <td className="px-4 py-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {item.flag}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{item.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden self-start">
          <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Process Exit Codes</h2>
          </div>
          <table className="w-full text-left text-xs tabular-nums">
            <tbody className="divide-y divide-slate-200">
              {EXIT_CODES.map((item) => (
                <tr key={item.code}>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 w-16">{item.code}</td>
                  <td className="px-4 py-3 text-slate-700">{item.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
