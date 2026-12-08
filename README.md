# TextScript

**TextScript** is a procedural, line-and-column-oriented scripting language for deterministic text file automation. This repository includes:

1. **FreePascal Interpreter & CLI (`pascal/`)** — A zero-dependency `{$mode objfpc}{$H+}` implementation featuring a lexer, recursive-descent AST parser, bytecode/enum-dispatched interpreter, 1-based text buffer engine, and CLI runner.
2. **Lazarus 5.0 SynEdit Highlighter (`pascal/SynHighlighterTextScript.pas`)** — A `TSynCustomHighlighter` component compatible with Lazarus 5.0 (`TLazEditHighlighterAttributes`, `InitForScanningLine`, `GetTokenClass` / `GetTokenClassAttribute`).
3. **Interactive Web Workbench (`src/`, `server.ts`)** — A browser-based sandbox with live trace execution, language documentation, Pascal source browser/downloader, and optional GitHub repository synchronization.

---

## Features

- **1-Based Line & Column Buffer**: Navigate across the whole document (`TOP`, `BOTTOM`, `GOTO_LINE`, `GOTO_COL`, `GOTO`, `MOVE_UP`, `MOVE_DOWN`) or within the current line (`LINE_START`, `LINE_END`, `MOVE_LEFT`, `MOVE_RIGHT`, `NEXT_WORD`, `PREV_WORD`, `SKIP_WS`).
- **Character & Line Editing**: Insert or delete text and individual characters (`INSERT`, `INSERT_CHAR`, `NEWLINE`, `INSERT_LINE`, `PREPEND_LINE`, `APPEND_LINE`, `DELETE_CHAR`, `DELETE`, `BACKSPACE`, `DELETE_LINE`, `CLEAR_LINE`, `TRIM_LINE`).
- **Find & Replace**: Search forward/backward or within the current line (`FIND`, `FIND_NEXT`, `FIND_PREV`, `FIND_IN_LINE`, `REPLACE`, `REPLACE_ALL`, `REPLACE_LINE`) with cursor tracking via `FOUND`, `FOUND_END_COL`, and `REPLACED`.
- **Control Flow & Variables**: `SET`/`LET` variables (`Int64`, `string`, `Boolean`), `IF/ELSEIF/ELSE/ENDIF`, `WHILE`, `FOR`, `REPEAT`, `FOREACH_LINE`, `BREAK`, `CONTINUE`, and built-in string/buffer functions (`LEN`, `UPPER`, `LOWER`, `TRIM`, `SUBSTR`, `CONTAINS`, `STARTS_WITH`, `ENDS_WITH`, `POS`, `STR`, `INT`, `CHR`, `UTF8_CHR`/`UCHR`, `ORD`, `GET_LINE`).
- **Lazarus IDE Support**: Drop-in `TSynTextScriptSyn` highlighter for `TSynEdit` in Lazarus 5.0+.

---

## Repository Structure

```text
.
├── LICENSE                        # MIT License
├── README.md                      # Project overview (this file)
├── server.ts                      # Express + Vite server with optional GitHub sync API
├── pascal/                        # FreePascal interpreter, CLI, docs & Lazarus highlighter
│   ├── textscript.pas             # CLI entry point
│   ├── uBuffer.pas                # 1-based line/column text buffer & find/replace engine
│   ├── uAST.pas                   # Token, AST, and value type definitions
│   ├── uLexer.pas                 # Tokenizer with escape sequences & line/column tracking
│   ├── uParser.pas                # Recursive-descent AST parser
│   ├── uInterpreter.pas           # Case/set-optimized AST interpreter
│   ├── SynHighlighterTextScript.pas # Lazarus 5.0 SynEdit syntax highlighter
│   ├── Makefile                   # Build & test targets for FreePascal
│   ├── LANGUAGE_DOCS.md           # Complete TextScript language manual
│   ├── README.md                  # Pascal directory summary
│   └── examples/                  # Sample .tsl scripts and input files
└── src/                           # React + TypeScript Interactive Workbench
    ├── App.tsx
    ├── engine/textscript.ts       # TypeScript parity interpreter for the browser sandbox
    ├── data/languageSpec.ts       # Command/function reference & embedded Pascal source list
    └── components/                # Sandbox, Docs, Pascal Source, and CLI Guide views
```

---

## FreePascal CLI Quick Start

### Prerequisites
- FreePascal Compiler (`fpc`)

### Build & Run
```bash
cd pascal
make
./textscript examples/csv_to_markdown.tsl examples/sample_data.csv
```

Run the bundled example tests or clean build artifacts:
```bash
make test
make clean
```

### CLI Usage
```text
textscript [options] <script-file> <input-file>
textscript [options] -e "<inline-script>" <input-file>
```

| Option | Description |
| :--- | :--- |
| `-o, --output <file>` | Write resulting text to `<file>` (default: stdout) |
| `-i, --in-place` | Overwrite `<input-file>` with the modified text |
| `-e, --exec <script>` | Execute an inline TextScript snippet instead of a script file |
| `--dry-run` | Run the script without writing output text |
| `--trace` | Log executed statements and cursor state to `stderr` |
| `--max-steps <n>` | Set loop/step execution limit (`-1` for no limit; default: `1000000`) |
| `-v, --version` | Print version and exit |
| `-h, --help` | Show CLI help and exit |

---

## Lazarus 5.0 SynEdit Highlighter

`pascal/SynHighlighterTextScript.pas` implements `TSynTextScriptSyn = class(TSynCustomHighlighter)` for Lazarus 5.0's `SynEdit` / `LazEdit` architecture.

To use it in a Lazarus application:
1. Add `pascal/SynHighlighterTextScript.pas` to your project or package unit path.
2. Instantiate `TSynTextScriptSyn` at runtime and assign it to `SynEdit.Highlighter` (or register it in a design-time package for the Object Inspector via `RegisterPlaceableHighlighter`).

---

## Web Workbench Quick Start

### Prerequisites
- Node.js 20+ and npm (or Bun)

### Run Locally
```bash
npm install
npm run dev
```
The workbench runs on `http://localhost:3000` and includes:
- **Sandbox**: Edit TextScript code and input text side-by-side, inspect step-by-step execution traces, and see live cursor coordinates.
- **Language Docs**: Searchable reference for commands, state variables, functions, and operators.
- **Pascal Source**: Browse all FreePascal units (including `SynHighlighterTextScript.pas`) or download the self-extracting shell bundle (`textscript-fpc-bundle.sh`).
- **CLI Guide**: Command-line flags and usage examples.

### Production Build & Typecheck
```bash
npm run lint
npm run build
npm start
```

### Optional GitHub Sync Configuration
Copy `.env.example` to configure GitHub repository integration in `server.ts`:
- `GITHUB_TOKEN`: Personal Access Token with repository Contents read/write access.
- `GITHUB_REPO`: Target repository in `owner/name` format (default: `varianus/textscript`).
- `GITHUB_BRANCH`: Target branch (default: `main`).

---

## Example Script

```text
# Append "[OK]" immediately after every "TODO" occurrence
TOP
SET count = 0
FIND "TODO"
WHILE FOUND DO
  GOTO_COL FOUND_END_COL
  INSERT " [OK]"
  SET count = count + 1
  FIND "TODO"
ENDWHILE
PRINT "Updated occurrences: " + STR(count)
```

For the full specification, see [`pascal/LANGUAGE_DOCS.md`](pascal/LANGUAGE_DOCS.md).

---

## License

This project is licensed under the **MIT License** — see [`LICENSE`](LICENSE) for details.
