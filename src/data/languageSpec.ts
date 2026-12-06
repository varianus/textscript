import normalizeLogScript from '../../pascal/examples/normalize_log.tsl?raw';
import sampleLogText from '../../pascal/examples/sample_log.txt?raw';
import addLineNumbersScript from '../../pascal/examples/add_line_numbers.tsl?raw';
import sampleCodeText from '../../pascal/examples/sample_code.txt?raw';
import csvToMarkdownScript from '../../pascal/examples/csv_to_markdown.tsl?raw';
import sampleCsvText from '../../pascal/examples/sample_data.csv?raw';

import textscriptPas from '../../pascal/textscript.pas?raw';
import uBufferPas from '../../pascal/uBuffer.pas?raw';
import uASTPas from '../../pascal/uAST.pas?raw';
import uLexerPas from '../../pascal/uLexer.pas?raw';
import uParserPas from '../../pascal/uParser.pas?raw';
import uInterpreterPas from '../../pascal/uInterpreter.pas?raw';
import synHighlighterPas from '../../pascal/SynHighlighterTextScript.pas?raw';
import makefileRaw from '../../pascal/Makefile?raw';
import languageDocsRaw from '../../pascal/LANGUAGE_DOCS.md?raw';
import licenseRaw from '../../LICENSE?raw';

export interface ScriptPreset {
  id: string;
  title: string;
  summary: string;
  script: string;
  input: string;
}

export const SCRIPT_PRESETS: ScriptPreset[] = [
  {
    id: 'csv-markdown',
    title: 'CSV to Markdown Table',
    summary: 'Uses FOREACH_LINE, TRIM_LINE, character-by-character scanning with CUR_CHAR, and a FOR loop to build a header divider.',
    script: csvToMarkdownScript,
    input: sampleCsvText,
  },
  {
    id: 'normalize-log',
    title: 'Log Sanitizer & Error Tagger',
    summary: 'Strips blank and DEBUG rows, collapses extra spaces, flags errors with a prefix, and prepends a report header.',
    script: normalizeLogScript,
    input: sampleLogText,
  },
  {
    id: 'line-numbers',
    title: 'Zero-Padded Line Numbering',
    summary: 'Expands tabs with REPLACE_ALL and prefixes every row using conditional formatting inside FOREACH_LINE.',
    script: addLineNumbersScript,
    input: sampleCodeText,
  },
  {
    id: 'cursor-surgery',
    title: 'Cursor Find, Char Edit & Loop',
    summary: 'Demonstrates FIND, WHILE FOUND, MOVE_RIGHT, DELETE_CHAR, BACKSPACE, and INSERT_CHAR on structured records.',
    script: `# Rewrite "item_XX: old" tokens using cursor & char commands
TOP
SET fixed = 0
FIND "item_"

WHILE FOUND DO
  MOVE_RIGHT 5
  DELETE_CHAR 2
  INSERT_CHAR "0"
  INSERT_CHAR "1"
  FIND_IN_LINE "old"
  IF FOUND THEN
    DELETE_CHAR 3
    INSERT "verified"
    SET fixed = fixed + 1
  ENDIF
  FIND "item_"
ENDWHILE

BOTTOM
NEWLINE
INSERT "# Verified entries: " + STR(fixed)
PRINT "Updated " + STR(fixed) + " items."`,
    input: `record_a -> item_99: old (pending)
record_b -> item_42: old (pending)
record_c -> item_07: active (ok)
record_d -> item_88: old (pending)`,
  },
];

export interface PascalSourceFile {
  id: string;
  filename: string;
  role: string;
  lines: number;
  content: string;
}

export const PASCAL_SOURCE_FILES: PascalSourceFile[] = [
  {
    id: 'cli',
    filename: 'textscript.pas',
    role: 'CLI entry point, argument parser (-o, -i, -e, --trace, --dry-run), and exit codes',
    lines: textscriptPas.split('\n').length,
    content: textscriptPas,
  },
  {
    id: 'buffer',
    filename: 'uBuffer.pas',
    role: '1-based line/column text buffer, cursor movement, text/char edits, and find/replace',
    lines: uBufferPas.split('\n').length,
    content: uBufferPas,
  },
  {
    id: 'ast',
    filename: 'uAST.pas',
    role: 'Token kinds, AST expression/statement nodes, and runtime value variants',
    lines: uASTPas.split('\n').length,
    content: uASTPas,
  },
  {
    id: 'lexer',
    filename: 'uLexer.pas',
    role: 'Tokenizer with string escape handling, comments, and line/column diagnostics',
    lines: uLexerPas.split('\n').length,
    content: uLexerPas,
  },
  {
    id: 'parser',
    filename: 'uParser.pas',
    role: 'Recursive-descent parser for commands, expressions, conditionals, and loops',
    lines: uParserPas.split('\n').length,
    content: uParserPas,
  },
  {
    id: 'interpreter',
    filename: 'uInterpreter.pas',
    role: 'AST evaluator, variable scopes, built-in functions, and execution trace hooks',
    lines: uInterpreterPas.split('\n').length,
    content: uInterpreterPas,
  },
  {
    id: 'synedit',
    filename: 'SynHighlighterTextScript.pas',
    role: 'Lazarus 5.0 SynEdit syntax highlighter (TSynCustomHighlighter)',
    lines: synHighlighterPas.split('\n').length,
    content: synHighlighterPas,
  },
  {
    id: 'makefile',
    filename: 'Makefile',
    role: 'FreePascal build rules and automated example test runner',
    lines: makefileRaw.split('\n').length,
    content: makefileRaw,
  },
  {
    id: 'docs',
    filename: 'LANGUAGE_DOCS.md',
    role: 'Full Markdown reference manual bundled with the FreePascal source',
    lines: languageDocsRaw.split('\n').length,
    content: languageDocsRaw,
  },
  {
    id: 'license',
    filename: 'LICENSE',
    role: 'MIT License governing the TextScript source and documentation',
    lines: licenseRaw.split('\n').length,
    content: licenseRaw,
  },
];

export interface DocCommand {
  syntax: string;
  aliases?: string;
  category: 'Whole-Text Movement' | 'Current-Row Movement' | 'Text & Char Editing' | 'Find & Replace' | 'Control Flow & Variables';
  description: string;
  example: string;
}

export const DOC_COMMANDS: DocCommand[] = [
  {
    syntax: 'TOP / BOTTOM',
    category: 'Whole-Text Movement',
    description: 'Jumps cursor to (1, 1) or to the end of the final line in the file.',
    example: 'TOP',
  },
  {
    syntax: 'GOTO line, col',
    category: 'Whole-Text Movement',
    description: 'Moves cursor directly to 1-based line and column (automatically clamped to valid bounds).',
    example: 'GOTO 4, 12',
  },
  {
    syntax: 'GOTO_LINE line / GOTO_COL col',
    aliases: 'GOTOLINE, GOTOCOL',
    category: 'Whole-Text Movement',
    description: 'Sets only the cursor line or only the cursor column.',
    example: 'GOTO_LINE 3',
  },
  {
    syntax: 'MOVE_UP [n] / MOVE_DOWN [n]',
    aliases: 'UP, DOWN',
    category: 'Whole-Text Movement',
    description: 'Moves cursor vertically by n lines (default 1) while clamping column.',
    example: 'MOVE_DOWN 2',
  },
  {
    syntax: 'NEXT_LINE / PREV_LINE',
    category: 'Whole-Text Movement',
    description: 'Moves to column 1 of the next or previous line.',
    example: 'NEXT_LINE',
  },
  {
    syntax: 'LINE_START / LINE_END',
    aliases: 'HOME, END',
    category: 'Current-Row Movement',
    description: 'Moves cursor to column 1 or immediately after the last character of the current line.',
    example: 'LINE_END',
  },
  {
    syntax: 'MOVE_LEFT [n] / MOVE_RIGHT [n]',
    aliases: 'LEFT, RIGHT',
    category: 'Current-Row Movement',
    description: 'Steps horizontally by n characters within the current row.',
    example: 'MOVE_RIGHT 4',
  },
  {
    syntax: 'NEXT_WORD [n] / PREV_WORD [n]',
    category: 'Current-Row Movement',
    description: 'Advances or rewinds cursor across n word boundaries (wrapping across line breaks).',
    example: 'NEXT_WORD 2',
  },
  {
    syntax: 'SKIP_WS',
    category: 'Current-Row Movement',
    description: 'Advances column past any spaces or tabs starting at the current cursor position.',
    example: 'SKIP_WS',
  },
  {
    syntax: 'INSERT text',
    category: 'Text & Char Editing',
    description: 'Inserts a string at (LINE, COL) and advances the cursor past the inserted text. Supports \\n.',
    example: 'INSERT "// TODO: "',
  },
  {
    syntax: 'INSERT_CHAR charOrCode',
    category: 'Text & Char Editing',
    description: 'Inserts a single character (first character/UTF-8 sequence of a string, or ASCII byte 0..255).',
    example: 'INSERT_CHAR UTF8_CHR("U+20AC")',
  },
  {
    syntax: 'NEWLINE',
    category: 'Text & Char Editing',
    description: 'Splits the current line at the cursor and moves to column 1 of the new line.',
    example: 'NEWLINE',
  },
  {
    syntax: 'INSERT_LINE / PREPEND_LINE / APPEND_LINE text',
    category: 'Text & Char Editing',
    description: 'Inserts a full line below current line, above current line, or at the end of the buffer.',
    example: 'APPEND_LINE "---"',
  },
  {
    syntax: 'DELETE_CHAR [n] / BACKSPACE [n]',
    aliases: 'DEL_CHAR, DELETE',
    category: 'Text & Char Editing',
    description: 'Deletes n characters forward from cursor or backward before cursor (joins lines across boundaries).',
    example: 'DELETE_CHAR 3',
  },
  {
    syntax: 'DELETE_LINE [n] / CLEAR_LINE / TRIM_LINE',
    category: 'Text & Char Editing',
    description: 'Deletes n whole lines, clears text on current line, or trims surrounding whitespace.',
    example: 'TRIM_LINE',
  },
  {
    syntax: 'FIND needle / FIND_PREV needle',
    aliases: 'FIND_NEXT',
    category: 'Find & Replace',
    description: 'Searches forward or backward across the buffer, moving cursor to match and updating FOUND and FOUND_END_COL.',
    example: 'FIND "ERROR"',
  },
  {
    syntax: 'FIND_IN_LINE needle',
    category: 'Find & Replace',
    description: 'Searches forward on the current row only and updates FOUND and FOUND_END_COL.',
    example: 'FIND_IN_LINE ":"',
  },
  {
    syntax: 'REPLACE old, new / REPLACE_LINE old, new',
    category: 'Find & Replace',
    description: 'Replaces the next match from cursor (or all matches on current line) and sets FOUND / REPLACED.',
    example: 'REPLACE "http://", "https://"',
  },
  {
    syntax: 'REPLACE_ALL old, new',
    category: 'Find & Replace',
    description: 'Replaces every occurrence in the whole buffer and stores the count in REPLACED.',
    example: 'REPLACE_ALL "\\t", "  "',
  },
  {
    syntax: 'IF cond THEN ... ELSEIF cond THEN ... ELSE ... ENDIF',
    aliases: 'ELIF',
    category: 'Control Flow & Variables',
    description: 'Conditional branching using comparison, boolean, and built-in state expressions.',
    example: 'IF CONTAINS(CUR_LINE, "WARN") THEN ... ENDIF',
  },
  {
    syntax: 'WHILE cond DO ... ENDWHILE',
    category: 'Control Flow & Variables',
    description: 'Repeats block while condition holds true. Supports BREAK and CONTINUE.',
    example: 'WHILE NOT AT_EOL DO ... ENDWHILE',
  },
  {
    syntax: 'FOR v = start TO end [STEP s] DO ... ENDFOR',
    category: 'Control Flow & Variables',
    description: 'Counted loop with ascending or descending integer step.',
    example: 'FOR i = 1 TO 5 DO ... ENDFOR',
  },
  {
    syntax: 'REPEAT n TIMES ... ENDREPEAT',
    category: 'Control Flow & Variables',
    description: 'Executes body a fixed number of times.',
    example: 'REPEAT 4 TIMES INSERT_CHAR " " ENDREPEAT',
  },
  {
    syntax: 'FOREACH_LINE ... ENDFOREACH',
    category: 'Control Flow & Variables',
    description: 'Iterates safely over every line in the buffer, even when lines are inserted or deleted.',
    example: 'FOREACH_LINE TRIM_LINE ENDFOREACH',
  },
  {
    syntax: 'SET name = expr / PRINT expr',
    aliases: 'LET',
    category: 'Control Flow & Variables',
    description: 'Assigns a variable or writes a diagnostic string to the execution output log.',
    example: 'SET count = count + 1',
  },
];

export const BUILTIN_SYMBOLS = [
  { name: 'LINE', type: 'Integer', desc: 'Current 1-based cursor line' },
  { name: 'COL', type: 'Integer', desc: 'Current 1-based cursor column' },
  { name: 'LINE_COUNT', type: 'Integer', desc: 'Total lines in buffer (alias: LINES)' },
  { name: 'LINE_LEN', type: 'Integer', desc: 'Length of current line' },
  { name: 'AT_EOF', type: 'Boolean', desc: 'True at end of last line' },
  { name: 'AT_EOL', type: 'Boolean', desc: 'True when COL > LINE_LEN' },
  { name: 'AT_SOL', type: 'Boolean', desc: 'True when COL = 1' },
  { name: 'FOUND', type: 'Boolean', desc: 'Result of last FIND* or REPLACE' },
  { name: 'FOUND_END_COL', type: 'Integer', desc: '1-based column immediately after last matched text (0 if not found)' },
  { name: 'REPLACED', type: 'Integer', desc: 'Count from last REPLACE* command' },
  { name: 'CUR_CHAR', type: 'String', desc: 'Character under cursor, or "" at EOL' },
  { name: 'CUR_LINE', type: 'String', desc: 'Full text of current line' },
  { name: 'LEN(s)', type: 'Integer', desc: 'String length' },
  { name: 'UPPER(s) / LOWER(s)', type: 'String', desc: 'Case conversion' },
  { name: 'TRIM(s)', type: 'String', desc: 'Strip surrounding whitespace' },
  { name: 'SUBSTR(s, start, len)', type: 'String', desc: '1-based substring slice' },
  { name: 'CONTAINS(s, sub)', type: 'Boolean', desc: 'Substring membership check' },
  { name: 'STARTS_WITH / ENDS_WITH', type: 'Boolean', desc: 'Prefix / suffix test' },
  { name: 'POS(sub, s)', type: 'Integer', desc: '1-based match index, or 0' },
  { name: 'STR(x) / INT(s)', type: 'Str / Int', desc: 'Type conversions' },
  { name: 'CHR(n) / ORD(s)', type: 'Str / Int', desc: 'ASCII byte conversions' },
  { name: 'UTF8_CHR(cp)', type: 'String', desc: 'Encode Unicode code point (int or "U+..."/"0x..."/"$...") as UTF-8 character (alias: UCHR)' },
  { name: 'GET_LINE(n)', type: 'String', desc: 'Read arbitrary 1-based line' },
];
