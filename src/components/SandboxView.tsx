import { useMemo, useState } from 'react';
import { Play, RotateCcw, Copy, Check, AlertCircle } from 'lucide-react';
import { runTextScript } from '../engine/textscript';
import { SCRIPT_PRESETS, type ScriptPreset } from '../data/languageSpec';

type OutputTab = 'buffer' | 'logs' | 'trace';

export function SandboxView() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SCRIPT_PRESETS[0].id);
  const [script, setScript] = useState<string>(SCRIPT_PRESETS[0].script);
  const [inputText, setInputText] = useState<string>(SCRIPT_PRESETS[0].input);
  const [traceEnabled, setTraceEnabled] = useState<boolean>(true);
  const [outputTab, setOutputTab] = useState<OutputTab>('buffer');
  const [copiedCli, setCopiedCli] = useState<boolean>(false);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);

  const result = useMemo(
    () => runTextScript(script, inputText, { trace: traceEnabled }),
    [script, inputText, traceEnabled]
  );

  const handleSelectPreset = (preset: ScriptPreset) => {
    setSelectedPresetId(preset.id);
    setScript(preset.script);
    setInputText(preset.input);
  };

  const handleReset = () => {
    const current = SCRIPT_PRESETS.find((p) => p.id === selectedPresetId) ?? SCRIPT_PRESETS[0];
    setScript(current.script);
    setInputText(current.input);
  };

  const handleCopyCli = async () => {
    const cliCmd = `./textscript ${traceEnabled ? '--trace ' : ''}examples/${selectedPresetId}.tsl input.txt`;
    await navigator.clipboard.writeText(cliCmd);
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 1800);
  };

  const handleCopyOutput = async () => {
    await navigator.clipboard.writeText(result.outputText);
    setCopiedOutput(true);
    setTimeout(() => setCopiedOutput(false), 1800);
  };

  const scriptLines = script.split('\n');
  const inputLines = inputText.split('\n');
  const varEntries = Object.entries(result.variables);

  return (
    <section className="space-y-6">
      {/* Workspace Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Interactive Interpreter Sandbox
          </h1>
          <p className="text-sm text-slate-600">
            Edit TextScript automation rules on the left and inspect live buffer transformations, cursor position, and trace logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
            {SCRIPT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedPresetId === preset.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.title}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Preset
          </button>
        </div>
      </div>

      {/* Main 2-column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Script + Input Buffer */}
        <div className="lg:col-span-6 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Script Editor Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">TextScript Source</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{scriptLines.length} lines</span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={traceEnabled}
                onChange={(e) => setTraceEnabled(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Record Execution Trace
            </label>
          </div>

          {/* Script Textarea */}
          <div className="relative flex bg-white border-b border-slate-200 min-h-[280px]">
            <div
              aria-hidden="true"
              className="py-3 px-3 text-right font-mono text-xs leading-6 text-slate-400 bg-slate-50/50 border-r border-slate-200 select-none tabular-nums min-w-[3rem]"
            >
              {scriptLines.map((_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              aria-label="TextScript editor"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              spellCheck={false}
              rows={12}
              className="w-full p-3 font-mono text-xs leading-6 text-slate-900 bg-white resize-y focus:outline-none"
            />
          </div>

          {/* Input Text Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">Input Text File</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{inputLines.length} lines</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{inputText.length} chars</span>
            </div>
            <span className="text-xs text-slate-500">Initial cursor: Line 1, Col 1</span>
          </div>

          {/* Input Textarea */}
          <div className="relative flex bg-white flex-1 min-h-[210px]">
            <div
              aria-hidden="true"
              className="py-3 px-3 text-right font-mono text-xs leading-6 text-slate-400 bg-slate-50/50 border-r border-slate-200 select-none tabular-nums min-w-[3rem]"
            >
              {inputLines.map((_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              aria-label="Input text file editor"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              spellCheck={false}
              rows={9}
              className="w-full p-3 font-mono text-xs leading-6 text-slate-900 bg-white resize-y focus:outline-none"
            />
          </div>
        </div>

        {/* Right Column: Live Output & Diagnostics */}
        <div className="lg:col-span-6 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setOutputTab('buffer')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === 'buffer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Output Buffer
              </button>
              <button
                type="button"
                onClick={() => setOutputTab('logs')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === 'logs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Print & Variables ({result.logs.length + varEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setOutputTab('trace')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === 'trace'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Trace ({result.traces.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyOutput}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedOutput ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedOutput ? 'Copied' : 'Copy Output'}
            </button>
          </div>

          {/* Execution Summary Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 border-b border-slate-200 text-xs text-slate-600 tabular-nums bg-white">
            <span>
              Status:{' '}
              <strong className={result.error ? 'text-red-600 font-semibold' : 'text-emerald-700 font-semibold'}>
                {result.error ? 'Error' : 'Completed'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Cursor: <strong className="text-slate-900 font-medium">L{result.cursorLine}:C{result.cursorCol}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Lines: <strong className="text-slate-900 font-medium">{result.lines.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Steps: <strong className="text-slate-900 font-medium">{result.stepsExecuted}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Found: <strong className="text-slate-900 font-medium">{result.found ? 'true' : 'false'}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Found End Col: <strong className="text-slate-900 font-medium">{result.foundEndCol}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Replaced: <strong className="text-slate-900 font-medium">{result.replacedCount}</strong>
            </span>
          </div>

          {result.error && (
            <div className="flex items-start gap-2.5 px-4 py-3 bg-red-50 border-b border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="font-mono break-words">{result.error}</div>
            </div>
          )}

          {/* Output Tab Body */}
          <div className="flex-1 overflow-auto bg-white min-h-[420px] max-h-[580px]">
            {outputTab === 'buffer' && (
              <div className="font-mono text-xs leading-6 divide-y divide-slate-100">
                {result.lines.map((lineText, idx) => {
                  const lineNum = idx + 1;
                  const isCursorLine = lineNum === result.cursorLine;
                  const colIdx = result.cursorCol - 1;
                  return (
                    <div
                      key={lineNum}
                      className={`flex items-stretch ${isCursorLine ? 'bg-blue-50/60' : 'hover:bg-slate-50/70'}`}
                    >
                      <span className="w-12 shrink-0 px-3 py-1 text-right text-slate-400 border-r border-slate-200 bg-slate-50/50 select-none tabular-nums">
                        {lineNum}
                      </span>
                      <pre className="px-3 py-1 whitespace-pre-wrap break-all text-slate-900 flex-1">
                        {isCursorLine ? (
                          <>
                            <span>{lineText.slice(0, colIdx)}</span>
                            <span
                              title={`Cursor at Line ${lineNum}, Col ${result.cursorCol}`}
                              className="inline-block bg-blue-700 text-white px-0.5 rounded-[2px] min-w-[0.55ch]"
                            >
                              {colIdx < lineText.length ? lineText[colIdx] : ' '}
                            </span>
                            <span>{colIdx < lineText.length ? lineText.slice(colIdx + 1) : ''}</span>
                          </>
                        ) : (
                          lineText || ' '
                        )}
                      </pre>
                    </div>
                  );
                })}
              </div>
            )}

            {outputTab === 'logs' && (
              <div className="divide-y divide-slate-200">
                <div className="p-4 space-y-2">
                  <h2 className="text-xs font-semibold text-slate-900">PRINT Output Stream</h2>
                  {result.logs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No PRINT statements executed. Add <code className="font-mono text-slate-700">PRINT expr</code> to inspect values.
                    </p>
                  ) : (
                    <ul className="space-y-1 font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3">
                      {result.logs.map((msg, i) => (
                        <li key={i}>{msg}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="p-4 space-y-2">
                  <h2 className="text-xs font-semibold text-slate-900">User Variables</h2>
                  {varEntries.length === 0 ? (
                    <p className="text-xs text-slate-500">No user variables assigned in this script.</p>
                  ) : (
                    <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 font-medium">Identifier</th>
                          <th className="px-3 py-2 font-medium">Final Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono">
                        {varEntries.map(([name, val]) => (
                          <tr key={name}>
                            <td className="px-3 py-2 text-slate-900 font-medium">{name}</td>
                            <td className="px-3 py-2 text-slate-700 tabular-nums">{val}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {outputTab === 'trace' && (
              <div>
                {!traceEnabled ? (
                  <div className="p-6 text-xs text-slate-500">
                    Execution tracing is disabled. Enable &ldquo;Record Execution Trace&rdquo; above the script editor to view statement-by-statement cursor updates.
                  </div>
                ) : result.traces.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">No trace events recorded.</div>
                ) : (
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 font-medium">Step</th>
                        <th className="px-3 py-2 font-medium">Script Line</th>
                        <th className="px-3 py-2 font-medium">Operation</th>
                        <th className="px-3 py-2 font-medium text-right">Buffer Cursor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {result.traces.map((t, idx) => (
                        <tr key={`${idx}-${t.step}`} className="hover:bg-slate-50">
                          <td className="px-3 py-1.5 text-slate-500">{t.step}</td>
                          <td className="px-3 py-1.5 text-slate-700">L{t.scriptLine}</td>
                          <td className="px-3 py-1.5 text-slate-900 font-medium">{t.statement}</td>
                          <td className="px-3 py-1.5 text-right text-blue-700">
                            L{t.bufLine}:C{t.bufCol}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CLI Invocation Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-white border border-slate-200 rounded-xl">
        <div className="flex items-center gap-3 overflow-x-auto">
          <Play className="w-4 h-4 text-blue-700 shrink-0" />
          <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
            FreePascal CLI Equivalent:
          </span>
          <code className="font-mono text-xs text-slate-900 whitespace-nowrap">
            ./textscript {traceEnabled ? '--trace ' : ''}examples/{selectedPresetId}.tsl input.txt
          </code>
        </div>
        <button
          type="button"
          onClick={handleCopyCli}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedCli ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedCli ? 'Copied Command' : 'Copy CLI'}
        </button>
      </div>
    </section>
  );
}
