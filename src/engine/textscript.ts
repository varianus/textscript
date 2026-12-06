export type ValueKind = 'int' | 'str' | 'bool';

export interface ScriptValue {
  kind: ValueKind;
  intVal: number;
  strVal: string;
  boolVal: boolean;
}

export const makeInt = (v: number): ScriptValue => ({
  kind: 'int',
  intVal: Math.trunc(v),
  strVal: '',
  boolVal: Math.trunc(v) !== 0,
});

export const makeStr = (v: string): ScriptValue => ({
  kind: 'str',
  intVal: 0,
  strVal: v,
  boolVal: v !== '',
});

export const makeBool = (v: boolean): ScriptValue => ({
  kind: 'bool',
  intVal: v ? 1 : 0,
  strVal: '',
  boolVal: v,
});

export const valueToString = (v: ScriptValue): string => {
  if (v.kind === 'int') return String(v.intVal);
  if (v.kind === 'str') return v.strVal;
  return v.boolVal ? 'true' : 'false';
};

export const valueToInt = (v: ScriptValue): number => {
  if (v.kind === 'int') return v.intVal;
  if (v.kind === 'bool') return v.boolVal ? 1 : 0;
  const parsed = Number.parseInt(v.strVal.trim(), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

export const valueToBool = (v: ScriptValue): boolean => {
  if (v.kind === 'bool') return v.boolVal;
  if (v.kind === 'int') return v.intVal !== 0;
  return v.strVal !== '';
};

const parseCodePointValue = (v: ScriptValue): number | null => {
  if (v.kind !== 'str') return valueToInt(v);
  const s = v.strVal.trim();
  if (s === '') return null;

  let hexDigits: string | null = null;
  if (/^u\+/i.test(s)) hexDigits = s.slice(2);
  else if (/^0x/i.test(s)) hexDigits = s.slice(2);
  else if (s.startsWith('$')) hexDigits = s.slice(1);

  if (hexDigits !== null) {
    if (!/^[0-9a-fA-F]+$/.test(hexDigits)) return null;
    if (hexDigits.length > 8) return 0x110000;
    const parsed = Number.parseInt(hexDigits, 16);
    return Number.isSafeInteger(parsed) ? parsed : 0x110000;
  }

  if (!/^[+-]?\d+$/.test(s)) return null;
  const parsed = Number.parseInt(s, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
};

const isWordChar = (c: string): boolean => /[A-Za-z0-9_]/.test(c);

export class TextBuffer {
  public lines: string[] = [''];
  public curLine = 1;
  public curCol = 1;
  public found = false;
  public foundEndCol = 0;
  public replacedCount = 0;

  constructor(initialText = '') {
    this.loadFromString(initialText);
  }

  public loadFromString(content: string): void {
    const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    this.lines = normalized.length === 0 ? [''] : normalized.split('\n');
    if (this.lines.length === 0) this.lines = [''];
    this.curLine = 1;
    this.curCol = 1;
    this.found = false;
    this.foundEndCol = 0;
    this.replacedCount = 0;
  }

  public asString(): string {
    return this.lines.join('\n');
  }

  private clampCursor(): void {
    if (this.lines.length === 0) this.lines = [''];
    if (this.curLine < 1) this.curLine = 1;
    else if (this.curLine > this.lines.length) this.curLine = this.lines.length;

    const len = this.lines[this.curLine - 1].length;
    if (this.curCol < 1) this.curCol = 1;
    else if (this.curCol > len + 1) this.curCol = len + 1;
  }

  public lineCount(): number {
    return this.lines.length;
  }

  public currentLineLength(): number {
    this.clampCursor();
    return this.lines[this.curLine - 1].length;
  }

  public currentLineText(): string {
    this.clampCursor();
    return this.lines[this.curLine - 1];
  }

  public currentChar(): string {
    this.clampCursor();
    const line = this.lines[this.curLine - 1];
    return this.curCol <= line.length ? line[this.curCol - 1] : '';
  }

  public atEOF(): boolean {
    this.clampCursor();
    return (
      this.curLine === this.lines.length &&
      this.curCol > this.lines[this.curLine - 1].length
    );
  }

  public atEOL(): boolean {
    this.clampCursor();
    return this.curCol > this.lines[this.curLine - 1].length;
  }

  public atSOL(): boolean {
    return this.curCol === 1;
  }

  public getLine(idx: number): string {
    if (idx >= 1 && idx <= this.lines.length) return this.lines[idx - 1];
    return '';
  }

  // Whole-text movement
  public moveTop(): void {
    this.curLine = 1;
    this.curCol = 1;
  }

  public moveBottom(): void {
    if (this.lines.length === 0) this.lines = [''];
    this.curLine = this.lines.length;
    this.curCol = this.lines[this.curLine - 1].length + 1;
  }

  public gotoLine(line: number): void {
    this.curLine = line;
    this.clampCursor();
  }

  public gotoCol(col: number): void {
    this.curCol = col;
    this.clampCursor();
  }

  public gotoPos(line: number, col: number): void {
    this.curLine = line;
    this.curCol = col;
    this.clampCursor();
  }

  public moveUp(count = 1): void {
    this.curLine -= count;
    this.clampCursor();
  }

  public moveDown(count = 1): void {
    this.curLine += count;
    this.clampCursor();
  }

  public nextLine(): void {
    if (this.curLine < this.lines.length) {
      this.curLine += 1;
      this.curCol = 1;
    } else {
      this.lineEnd();
    }
  }

  public prevLine(): void {
    if (this.curLine > 1) {
      this.curLine -= 1;
      this.curCol = 1;
    } else {
      this.curCol = 1;
    }
  }

  // Current-row movement
  public lineStart(): void {
    this.curCol = 1;
  }

  public lineEnd(): void {
    this.clampCursor();
    this.curCol = this.lines[this.curLine - 1].length + 1;
  }

  public moveLeft(count = 1): void {
    this.curCol -= count;
    if (this.curCol < 1) this.curCol = 1;
  }

  public moveRight(count = 1): void {
    this.clampCursor();
    const maxCol = this.lines[this.curLine - 1].length + 1;
    this.curCol += count;
    if (this.curCol > maxCol) this.curCol = maxCol;
  }

  public nextWord(count = 1): void {
    for (let i = 0; i < count; i++) {
      this.clampCursor();
      let line = this.lines[this.curLine - 1];
      let len = line.length;
      if (this.curCol > len) {
        if (this.curLine < this.lines.length) {
          this.curLine += 1;
          this.curCol = 1;
          line = this.lines[this.curLine - 1];
          len = line.length;
          while (this.curCol <= len && !isWordChar(line[this.curCol - 1])) {
            this.curCol += 1;
          }
        }
        continue;
      }
      if (isWordChar(line[this.curCol - 1])) {
        while (this.curCol <= len && isWordChar(line[this.curCol - 1])) {
          this.curCol += 1;
        }
      }
      while (this.curCol <= len && !isWordChar(line[this.curCol - 1])) {
        this.curCol += 1;
      }
    }
    this.clampCursor();
  }

  public prevWord(count = 1): void {
    for (let i = 0; i < count; i++) {
      this.clampCursor();
      if (this.curCol <= 1) {
        if (this.curLine > 1) {
          this.curLine -= 1;
          this.curCol = this.lines[this.curLine - 1].length + 1;
        } else {
          continue;
        }
      }
      const line = this.lines[this.curLine - 1];
      if (this.curCol > line.length + 1) this.curCol = line.length + 1;
      while (this.curCol > 1 && !isWordChar(line[this.curCol - 2])) {
        this.curCol -= 1;
      }
      while (this.curCol > 1 && isWordChar(line[this.curCol - 2])) {
        this.curCol -= 1;
      }
    }
    this.clampCursor();
  }

  public skipWhitespace(): void {
    this.clampCursor();
    const line = this.lines[this.curLine - 1];
    while (this.curCol <= line.length && (line[this.curCol - 1] === ' ' || line[this.curCol - 1] === '\t')) {
      this.curCol += 1;
    }
  }

  // Insertion & deletion
  public insertText(s: string): void {
    if (s === '') return;
    this.clampCursor();
    const normalized = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const cur = this.lines[this.curLine - 1];
    const before = cur.slice(0, this.curCol - 1);
    const after = cur.slice(this.curCol - 1);

    if (!normalized.includes('\n')) {
      this.lines[this.curLine - 1] = before + normalized + after;
      this.curCol += normalized.length;
      return;
    }

    const parts = normalized.split('\n');
    const inserted: string[] = [
      before + parts[0],
      ...parts.slice(1, -1),
      parts[parts.length - 1] + after,
    ];
    this.lines.splice(this.curLine - 1, 1, ...inserted);
    this.curLine += parts.length - 1;
    this.curCol = parts[parts.length - 1].length + 1;
    this.clampCursor();
  }

  public insertChar(ch: string): void {
    if (ch.length > 0) this.insertText(ch[0]);
  }

  public insertNewline(): void {
    this.insertText('\n');
  }

  public insertLineBelow(s: string): void {
    this.clampCursor();
    this.lines.splice(this.curLine, 0, s);
    this.curLine += 1;
    this.curCol = 1;
  }

  public prependLineAbove(s: string): void {
    this.clampCursor();
    this.lines.splice(this.curLine - 1, 0, s);
    this.curCol = 1;
  }

  public appendLineToEnd(s: string): void {
    this.lines.push(s);
    this.curLine = this.lines.length;
    this.curCol = s.length + 1;
  }

  public deleteCharsForward(count = 1): void {
    let remaining = count;
    while (remaining > 0) {
      this.clampCursor();
      const line = this.lines[this.curLine - 1];
      if (this.curCol <= line.length) {
        const avail = line.length - this.curCol + 1;
        const del = Math.min(remaining, avail);
        this.lines[this.curLine - 1] =
          line.slice(0, this.curCol - 1) + line.slice(this.curCol - 1 + del);
        remaining -= del;
      } else if (this.curLine < this.lines.length) {
        const nextL = this.lines[this.curLine];
        this.lines[this.curLine - 1] = line + nextL;
        this.lines.splice(this.curLine, 1);
        remaining -= 1;
      } else {
        break;
      }
    }
    this.clampCursor();
  }

  public backspaceChars(count = 1): void {
    let remaining = count;
    while (remaining > 0) {
      this.clampCursor();
      if (this.curCol > 1) {
        const line = this.lines[this.curLine - 1];
        const canDel = this.curCol - 1;
        const del = Math.min(remaining, canDel);
        this.lines[this.curLine - 1] =
          line.slice(0, this.curCol - 1 - del) + line.slice(this.curCol - 1);
        this.curCol -= del;
        remaining -= del;
      } else if (this.curLine > 1) {
        const prevL = this.lines[this.curLine - 2];
        const curL = this.lines[this.curLine - 1];
        this.lines[this.curLine - 2] = prevL + curL;
        this.lines.splice(this.curLine - 1, 1);
        this.curLine -= 1;
        this.curCol = prevL.length + 1;
        remaining -= 1;
      } else {
        break;
      }
    }
    this.clampCursor();
  }

  public deleteLines(count = 1): void {
    for (let i = 0; i < count; i++) {
      if (this.lines.length <= 1) {
        this.lines[0] = '';
        this.curLine = 1;
        this.curCol = 1;
        break;
      }
      this.lines.splice(this.curLine - 1, 1);
      this.clampCursor();
    }
    this.curCol = 1;
    this.clampCursor();
  }

  public clearLine(): void {
    this.clampCursor();
    this.lines[this.curLine - 1] = '';
    this.curCol = 1;
  }

  public trimCurrentLine(): void {
    this.clampCursor();
    this.lines[this.curLine - 1] = this.lines[this.curLine - 1].trim();
    this.clampCursor();
  }

  // Find & replace
  public findForward(needle: string): boolean {
    this.found = false;
    this.foundEndCol = 0;
    if (needle === '') return false;
    this.clampCursor();
    for (let l = this.curLine; l <= this.lines.length; l++) {
      const line = this.lines[l - 1];
      const startIdx = l === this.curLine ? this.curCol - 1 : 0;
      const idx = line.indexOf(needle, startIdx);
      if (idx !== -1) {
        this.curLine = l;
        this.curCol = idx + 1;
        this.found = true;
        this.foundEndCol = this.curCol + needle.length;
        return true;
      }
    }
    return false;
  }

  public findBackward(needle: string): boolean {
    this.found = false;
    this.foundEndCol = 0;
    if (needle === '') return false;
    this.clampCursor();
    for (let l = this.curLine; l >= 1; l--) {
      const line = this.lines[l - 1];
      const limit = l === this.curLine ? this.curCol - 1 : line.length;
      if (limit < needle.length) continue;
      const sub = line.slice(0, limit);
      const idx = sub.lastIndexOf(needle);
      if (idx !== -1) {
        this.curLine = l;
        this.curCol = idx + 1;
        this.found = true;
        this.foundEndCol = this.curCol + needle.length;
        return true;
      }
    }
    return false;
  }

  public findInLine(needle: string): boolean {
    this.found = false;
    this.foundEndCol = 0;
    if (needle === '') return false;
    this.clampCursor();
    const line = this.lines[this.curLine - 1];
    const idx = line.indexOf(needle, this.curCol - 1);
    if (idx !== -1) {
      this.curCol = idx + 1;
      this.found = true;
      this.foundEndCol = this.curCol + needle.length;
      return true;
    }
    return false;
  }

  public replaceNext(oldStr: string, newStr: string): boolean {
    if (oldStr === '') {
      this.found = false;
      this.foundEndCol = 0;
      this.replacedCount = 0;
      return false;
    }
    if (this.findForward(oldStr)) {
      const line = this.lines[this.curLine - 1];
      const start = this.curCol - 1;
      this.lines[this.curLine - 1] =
        line.slice(0, start) + newStr + line.slice(start + oldStr.length);
      this.curCol += newStr.length;
      this.foundEndCol = this.curCol;
      this.clampCursor();
      this.replacedCount = 1;
      this.found = true;
      return true;
    }
    this.replacedCount = 0;
    this.found = false;
    this.foundEndCol = 0;
    return false;
  }

  public replaceAll(oldStr: string, newStr: string): number {
    this.foundEndCol = 0;
    if (oldStr === '') {
      this.replacedCount = 0;
      this.found = false;
      return 0;
    }
    let count = 0;
    for (let l = 0; l < this.lines.length; l++) {
      let line = this.lines[l];
      let startPos = 0;
      let idx = line.indexOf(oldStr, startPos);
      while (idx !== -1) {
        line = line.slice(0, idx) + newStr + line.slice(idx + oldStr.length);
        count += 1;
        startPos = idx + newStr.length;
        if (startPos > line.length) break;
        idx = line.indexOf(oldStr, startPos);
      }
      this.lines[l] = line;
    }
    this.replacedCount = count;
    this.found = count > 0;
    this.clampCursor();
    return count;
  }

  public replaceInLine(oldStr: string, newStr: string): number {
    this.foundEndCol = 0;
    if (oldStr === '') {
      this.replacedCount = 0;
      this.found = false;
      return 0;
    }
    this.clampCursor();
    let line = this.lines[this.curLine - 1];
    let count = 0;
    let lastEndCol = 0;
    let startPos = 0;
    let idx = line.indexOf(oldStr, startPos);
    while (idx !== -1) {
      line = line.slice(0, idx) + newStr + line.slice(idx + oldStr.length);
      count += 1;
      startPos = idx + newStr.length;
      lastEndCol = startPos + 1;
      if (startPos > line.length) break;
      idx = line.indexOf(oldStr, startPos);
    }
    this.lines[this.curLine - 1] = line;
    this.replacedCount = count;
    this.found = count > 0;
    this.foundEndCol = lastEndCol;
    this.clampCursor();
    return count;
  }
}

type TokenKind =
  | 'EOF'
  | 'NEWLINE'
  | 'IDENT'
  | 'INT'
  | 'STR'
  | 'ASSIGN'
  | 'PLUS'
  | 'MINUS'
  | 'STAR'
  | 'SLASH'
  | 'EQ'
  | 'NEQ'
  | 'LT'
  | 'LTE'
  | 'GT'
  | 'GTE'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'KW_SET'
  | 'KW_LET'
  | 'KW_IF'
  | 'KW_THEN'
  | 'KW_ELSEIF'
  | 'KW_ELSE'
  | 'KW_ENDIF'
  | 'KW_WHILE'
  | 'KW_DO'
  | 'KW_ENDWHILE'
  | 'KW_FOR'
  | 'KW_TO'
  | 'KW_STEP'
  | 'KW_ENDFOR'
  | 'KW_REPEAT'
  | 'KW_TIMES'
  | 'KW_ENDREPEAT'
  | 'KW_FOREACH_LINE'
  | 'KW_ENDFOREACH'
  | 'KW_BREAK'
  | 'KW_CONTINUE'
  | 'KW_AND'
  | 'KW_OR'
  | 'KW_NOT'
  | 'KW_MOD'
  | 'KW_TRUE'
  | 'KW_FALSE'
  | 'KW_PRINT';

interface Token {
  kind: TokenKind;
  lexeme: string;
  intVal: number;
  line: number;
  col: number;
}

const KEYWORDS: Record<string, TokenKind> = {
  SET: 'KW_SET',
  LET: 'KW_LET',
  IF: 'KW_IF',
  THEN: 'KW_THEN',
  ELSEIF: 'KW_ELSEIF',
  ELIF: 'KW_ELSEIF',
  ELSE: 'KW_ELSE',
  ENDIF: 'KW_ENDIF',
  WHILE: 'KW_WHILE',
  DO: 'KW_DO',
  ENDWHILE: 'KW_ENDWHILE',
  FOR: 'KW_FOR',
  TO: 'KW_TO',
  STEP: 'KW_STEP',
  ENDFOR: 'KW_ENDFOR',
  REPEAT: 'KW_REPEAT',
  TIMES: 'KW_TIMES',
  ENDREPEAT: 'KW_ENDREPEAT',
  FOREACH_LINE: 'KW_FOREACH_LINE',
  ENDFOREACH: 'KW_ENDFOREACH',
  BREAK: 'KW_BREAK',
  CONTINUE: 'KW_CONTINUE',
  AND: 'KW_AND',
  OR: 'KW_OR',
  NOT: 'KW_NOT',
  MOD: 'KW_MOD',
  TRUE: 'KW_TRUE',
  FALSE: 'KW_FALSE',
  PRINT: 'KW_PRINT',
};

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    if (ch === '\r') {
      i += 1;
      if (i < len && source[i] === '\n') i += 1;
      tokens.push({ kind: 'NEWLINE', lexeme: '\\n', intVal: 0, line, col });
      line += 1;
      col = 1;
      continue;
    }
    if (ch === '\n') {
      tokens.push({ kind: 'NEWLINE', lexeme: '\\n', intVal: 0, line, col });
      i += 1;
      line += 1;
      col = 1;
      continue;
    }
    if (ch === ';') {
      tokens.push({ kind: 'NEWLINE', lexeme: ';', intVal: 0, line, col });
      i += 1;
      col += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '#' || (ch === '/' && i + 1 < len && source[i + 1] === '/')) {
      while (i < len && source[i] !== '\n' && source[i] !== '\r') {
        i += 1;
        col += 1;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startCol = col;
      i += 1;
      col += 1;
      let buf = '';
      while (i < len && source[i] !== quote) {
        if (source[i] === '\n' || source[i] === '\r') {
          throw new Error(`Lexer Error: Unterminated string literal at line ${line}, col ${startCol}`);
        }
        if (source[i] === '\\') {
          i += 1;
          col += 1;
          if (i >= len) {
            throw new Error(`Lexer Error: Unterminated escape sequence at line ${line}, col ${col}`);
          }
          const esc = source[i];
          if (esc === 'n') buf += '\n';
          else if (esc === 'r') buf += '\r';
          else if (esc === 't') buf += '\t';
          else if (esc === '\\') buf += '\\';
          else if (esc === '"') buf += '"';
          else if (esc === "'") buf += "'";
          else buf += esc;
        } else {
          buf += source[i];
        }
        i += 1;
        col += 1;
      }
      if (i >= len) {
        throw new Error(`Lexer Error: Unterminated string literal at line ${line}, col ${startCol}`);
      }
      i += 1;
      col += 1;
      tokens.push({ kind: 'STR', lexeme: buf, intVal: 0, line, col: startCol });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      const startCol = col;
      let buf = '';
      while (i < len && /[0-9]/.test(source[i])) {
        buf += source[i];
        i += 1;
        col += 1;
      }
      tokens.push({ kind: 'INT', lexeme: buf, intVal: Number.parseInt(buf, 10), line, col: startCol });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const startCol = col;
      let buf = '';
      while (i < len && /[A-Za-z0-9_]/.test(source[i])) {
        buf += source[i];
        i += 1;
        col += 1;
      }
      const kind = KEYWORDS[buf.toUpperCase()] ?? 'IDENT';
      tokens.push({ kind, lexeme: buf, intVal: 0, line, col: startCol });
      continue;
    }

    const two = source.slice(i, i + 2);
    if (two === '!=' || two === '<>') {
      tokens.push({ kind: 'NEQ', lexeme: two, intVal: 0, line, col });
      i += 2;
      col += 2;
      continue;
    }
    if (two === '<=') {
      tokens.push({ kind: 'LTE', lexeme: '<=', intVal: 0, line, col });
      i += 2;
      col += 2;
      continue;
    }
    if (two === '>=') {
      tokens.push({ kind: 'GTE', lexeme: '>=', intVal: 0, line, col });
      i += 2;
      col += 2;
      continue;
    }
    if (two === '==') {
      tokens.push({ kind: 'EQ', lexeme: '==', intVal: 0, line, col });
      i += 2;
      col += 2;
      continue;
    }

    const singleMap: Record<string, TokenKind> = {
      '=': 'ASSIGN',
      '+': 'PLUS',
      '-': 'MINUS',
      '*': 'STAR',
      '/': 'SLASH',
      '<': 'LT',
      '>': 'GT',
      '(': 'LPAREN',
      ')': 'RPAREN',
      ',': 'COMMA',
    };
    const sk = singleMap[ch];
    if (!sk) {
      throw new Error(`Lexer Error: Unexpected character "${ch}" at line ${line}, col ${col}`);
    }
    tokens.push({ kind: sk, lexeme: ch, intVal: 0, line, col });
    i += 1;
    col += 1;
  }

  tokens.push({ kind: 'EOF', lexeme: '', intVal: 0, line, col });
  return tokens;
}

type ExprNode =
  | { kind: 'literal'; line: number; col: number; val: ScriptValue }
  | { kind: 'var'; line: number; col: number; name: string }
  | { kind: 'unary'; line: number; col: number; op: string; left: ExprNode }
  | { kind: 'binary'; line: number; col: number; op: string; left: ExprNode; right: ExprNode }
  | { kind: 'call'; line: number; col: number; name: string; args: ExprNode[] };

type StmtNode =
  | { kind: 'command'; line: number; col: number; name: string; args: ExprNode[] }
  | { kind: 'assign'; line: number; col: number; name: string; expr: ExprNode }
  | { kind: 'print'; line: number; col: number; expr: ExprNode }
  | { kind: 'break'; line: number; col: number }
  | { kind: 'continue'; line: number; col: number }
  | {
      kind: 'if';
      line: number;
      col: number;
      branches: { cond: ExprNode; body: StmtNode[] }[];
      elseBody: StmtNode[];
    }
  | { kind: 'while'; line: number; col: number; cond: ExprNode; body: StmtNode[] }
  | {
      kind: 'for';
      line: number;
      col: number;
      name: string;
      startExpr: ExprNode;
      endExpr: ExprNode;
      stepExpr?: ExprNode;
      body: StmtNode[];
    }
  | { kind: 'repeat'; line: number; col: number; countExpr: ExprNode; body: StmtNode[] }
  | { kind: 'foreach_line'; line: number; col: number; body: StmtNode[] };

const BLOCK_STOPS: TokenKind[] = [
  'EOF',
  'KW_ENDIF',
  'KW_ELSEIF',
  'KW_ELSE',
  'KW_ENDWHILE',
  'KW_ENDFOR',
  'KW_ENDREPEAT',
  'KW_ENDFOREACH',
];

export class Parser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    const idx = this.pos + offset;
    if (idx >= 0 && idx < this.tokens.length) return this.tokens[idx];
    return this.tokens[this.tokens.length - 1];
  }

  private advance(): Token {
    const tok = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos += 1;
    return tok;
  }

  private match(kind: TokenKind): boolean {
    if (this.peek().kind === kind) {
      this.advance();
      return true;
    }
    return false;
  }

  private expect(kind: TokenKind, msg: string): Token {
    const t = this.peek();
    if (t.kind !== kind) {
      throw new Error(`Syntax Error: ${msg} (got "${t.lexeme}" at line ${t.line}, col ${t.col})`);
    }
    return this.advance();
  }

  private skipNewlines(): void {
    while (this.peek().kind === 'NEWLINE') this.advance();
  }

  private isAtBlockEnd(stops: TokenKind[]): boolean {
    const k = this.peek().kind;
    return k === 'EOF' || stops.includes(k);
  }

  public parseProgram(): StmtNode[] {
    return this.parseBlock(['EOF']);
  }

  private parseBlock(stops: TokenKind[]): StmtNode[] {
    const stmts: StmtNode[] = [];
    this.skipNewlines();
    while (!this.isAtBlockEnd(stops)) {
      stmts.push(this.parseStatement());
      if (this.peek().kind !== 'EOF' && !this.isAtBlockEnd(stops)) {
        if (this.peek().kind === 'NEWLINE') {
          this.skipNewlines();
        } else {
          const t = this.peek();
          throw new Error(
            `Syntax Error: Expected newline after statement (got "${t.lexeme}" at line ${t.line}, col ${t.col})`
          );
        }
      } else {
        this.skipNewlines();
      }
    }
    return stmts;
  }

  private parseStatement(): StmtNode {
    const t = this.peek();
    switch (t.kind) {
      case 'KW_SET':
      case 'KW_LET':
        return this.parseSet();
      case 'KW_IF':
        return this.parseIf();
      case 'KW_WHILE':
        return this.parseWhile();
      case 'KW_FOR':
        return this.parseFor();
      case 'KW_REPEAT':
        return this.parseRepeat();
      case 'KW_FOREACH_LINE':
        return this.parseForEachLine();
      case 'KW_PRINT':
        return this.parsePrint();
      case 'KW_BREAK':
        this.advance();
        return { kind: 'break', line: t.line, col: t.col };
      case 'KW_CONTINUE':
        this.advance();
        return { kind: 'continue', line: t.line, col: t.col };
      case 'IDENT':
        return this.parseCommand();
      default:
        throw new Error(`Syntax Error: Unexpected token "${t.lexeme}" at line ${t.line}, col ${t.col}`);
    }
  }

  private parseSet(): StmtNode {
    const kw = this.advance();
    const nameTok = this.expect('IDENT', `Expected variable name after ${kw.lexeme}`);
    this.expect('ASSIGN', 'Expected "=" in variable assignment');
    return {
      kind: 'assign',
      line: kw.line,
      col: kw.col,
      name: nameTok.lexeme.toUpperCase(),
      expr: this.parseExpression(),
    };
  }

  private parseIf(): StmtNode {
    const ifTok = this.advance();
    const branches: { cond: ExprNode; body: StmtNode[] }[] = [];
    const firstCond = this.parseExpression();
    this.expect('KW_THEN', 'Expected THEN after IF condition');
    branches.push({
      cond: firstCond,
      body: this.parseBlock(['KW_ELSEIF', 'KW_ELSE', 'KW_ENDIF']),
    });
    while (this.match('KW_ELSEIF')) {
      const cond = this.parseExpression();
      this.expect('KW_THEN', 'Expected THEN after ELSEIF condition');
      branches.push({
        cond,
        body: this.parseBlock(['KW_ELSEIF', 'KW_ELSE', 'KW_ENDIF']),
      });
    }
    let elseBody: StmtNode[] = [];
    if (this.match('KW_ELSE')) {
      elseBody = this.parseBlock(['KW_ENDIF']);
    }
    this.expect('KW_ENDIF', 'Expected ENDIF to close IF block');
    return { kind: 'if', line: ifTok.line, col: ifTok.col, branches, elseBody };
  }

  private parseWhile(): StmtNode {
    const tok = this.advance();
    const cond = this.parseExpression();
    this.expect('KW_DO', 'Expected DO after WHILE condition');
    const body = this.parseBlock(['KW_ENDWHILE']);
    this.expect('KW_ENDWHILE', 'Expected ENDWHILE to close WHILE loop');
    return { kind: 'while', line: tok.line, col: tok.col, cond, body };
  }

  private parseFor(): StmtNode {
    const tok = this.advance();
    const varTok = this.expect('IDENT', 'Expected loop variable after FOR');
    this.expect('ASSIGN', 'Expected "=" in FOR loop');
    const startExpr = this.parseExpression();
    this.expect('KW_TO', 'Expected TO in FOR loop');
    const endExpr = this.parseExpression();
    const stepExpr = this.match('KW_STEP') ? this.parseExpression() : undefined;
    this.expect('KW_DO', 'Expected DO in FOR loop');
    const body = this.parseBlock(['KW_ENDFOR']);
    this.expect('KW_ENDFOR', 'Expected ENDFOR to close FOR loop');
    return {
      kind: 'for',
      line: tok.line,
      col: tok.col,
      name: varTok.lexeme.toUpperCase(),
      startExpr,
      endExpr,
      stepExpr,
      body,
    };
  }

  private parseRepeat(): StmtNode {
    const tok = this.advance();
    const countExpr = this.parseExpression();
    this.expect('KW_TIMES', 'Expected TIMES after REPEAT count');
    const body = this.parseBlock(['KW_ENDREPEAT']);
    this.expect('KW_ENDREPEAT', 'Expected ENDREPEAT to close REPEAT loop');
    return { kind: 'repeat', line: tok.line, col: tok.col, countExpr, body };
  }

  private parseForEachLine(): StmtNode {
    const tok = this.advance();
    if (this.peek().kind === 'KW_DO') this.advance();
    const body = this.parseBlock(['KW_ENDFOREACH']);
    this.expect('KW_ENDFOREACH', 'Expected ENDFOREACH to close FOREACH_LINE loop');
    return { kind: 'foreach_line', line: tok.line, col: tok.col, body };
  }

  private parsePrint(): StmtNode {
    const tok = this.advance();
    return { kind: 'print', line: tok.line, col: tok.col, expr: this.parseExpression() };
  }

  private parseCommand(): StmtNode {
    const tok = this.advance();
    const args: ExprNode[] = [];
    if (this.peek().kind !== 'NEWLINE' && !BLOCK_STOPS.includes(this.peek().kind)) {
      do {
        args.push(this.parseExpression());
      } while (this.match('COMMA'));
    }
    return {
      kind: 'command',
      line: tok.line,
      col: tok.col,
      name: tok.lexeme.toUpperCase(),
      args,
    };
  }

  private parseExpression(): ExprNode {
    return this.parseOr();
  }

  private parseOr(): ExprNode {
    let left = this.parseAnd();
    while (this.peek().kind === 'KW_OR') {
      const op = this.advance();
      left = { kind: 'binary', line: op.line, col: op.col, op: 'OR', left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): ExprNode {
    let left = this.parseEquality();
    while (this.peek().kind === 'KW_AND') {
      const op = this.advance();
      left = { kind: 'binary', line: op.line, col: op.col, op: 'AND', left, right: this.parseEquality() };
    }
    return left;
  }

  private parseEquality(): ExprNode {
    let left = this.parseComparison();
    while (['ASSIGN', 'EQ', 'NEQ'].includes(this.peek().kind)) {
      const op = this.advance();
      left = {
        kind: 'binary',
        line: op.line,
        col: op.col,
        op: op.kind === 'NEQ' ? '!=' : '=',
        left,
        right: this.parseComparison(),
      };
    }
    return left;
  }

  private parseComparison(): ExprNode {
    let left = this.parseTerm();
    while (['LT', 'LTE', 'GT', 'GTE'].includes(this.peek().kind)) {
      const op = this.advance();
      left = { kind: 'binary', line: op.line, col: op.col, op: op.lexeme, left, right: this.parseTerm() };
    }
    return left;
  }

  private parseTerm(): ExprNode {
    let left = this.parseFactor();
    while (['PLUS', 'MINUS'].includes(this.peek().kind)) {
      const op = this.advance();
      left = { kind: 'binary', line: op.line, col: op.col, op: op.lexeme, left, right: this.parseFactor() };
    }
    return left;
  }

  private parseFactor(): ExprNode {
    let left = this.parseUnary();
    while (['STAR', 'SLASH', 'KW_MOD'].includes(this.peek().kind)) {
      const op = this.advance();
      left = {
        kind: 'binary',
        line: op.line,
        col: op.col,
        op: op.kind === 'KW_MOD' ? 'MOD' : op.lexeme,
        left,
        right: this.parseUnary(),
      };
    }
    return left;
  }

  private parseUnary(): ExprNode {
    if (this.peek().kind === 'MINUS' || this.peek().kind === 'KW_NOT') {
      const op = this.advance();
      return {
        kind: 'unary',
        line: op.line,
        col: op.col,
        op: op.kind === 'KW_NOT' ? 'NOT' : '-',
        left: this.parseUnary(),
      };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ExprNode {
    const t = this.peek();
    if (t.kind === 'INT') {
      this.advance();
      return { kind: 'literal', line: t.line, col: t.col, val: makeInt(t.intVal) };
    }
    if (t.kind === 'STR') {
      this.advance();
      return { kind: 'literal', line: t.line, col: t.col, val: makeStr(t.lexeme) };
    }
    if (t.kind === 'KW_TRUE') {
      this.advance();
      return { kind: 'literal', line: t.line, col: t.col, val: makeBool(true) };
    }
    if (t.kind === 'KW_FALSE') {
      this.advance();
      return { kind: 'literal', line: t.line, col: t.col, val: makeBool(false) };
    }
    if (t.kind === 'LPAREN') {
      this.advance();
      const expr = this.parseExpression();
      this.expect('RPAREN', 'Expected ")" after expression');
      return expr;
    }
    if (t.kind === 'IDENT') {
      this.advance();
      if (this.match('LPAREN')) {
        const args: ExprNode[] = [];
        if (this.peek().kind !== 'RPAREN') {
          do {
            args.push(this.parseExpression());
          } while (this.match('COMMA'));
        }
        this.expect('RPAREN', 'Expected ")" after function arguments');
        return { kind: 'call', line: t.line, col: t.col, name: t.lexeme.toUpperCase(), args };
      }
      return { kind: 'var', line: t.line, col: t.col, name: t.lexeme.toUpperCase() };
    }
    throw new Error(`Syntax Error: Unexpected expression token "${t.lexeme}" at line ${t.line}, col ${t.col}`);
  }
}

export interface TraceEvent {
  step: number;
  scriptLine: number;
  statement: string;
  bufLine: number;
  bufCol: number;
}

export interface ExecutionResult {
  outputText: string;
  lines: string[];
  cursorLine: number;
  cursorCol: number;
  found: boolean;
  foundEndCol: number;
  replacedCount: number;
  stepsExecuted: number;
  logs: string[];
  traces: TraceEvent[];
  variables: Record<string, string>;
  error: string | null;
}

type FlowSignal = 'none' | 'break' | 'continue';

export function runTextScript(
  scriptSource: string,
  inputText: string,
  options: { maxSteps?: number; trace?: boolean } = {}
): ExecutionResult {
  const maxSteps = options.maxSteps ?? 250000;
  const traceEnabled = options.trace ?? false;
  const buffer = new TextBuffer(inputText);
  const vars = new Map<string, ScriptValue>();
  const logs: string[] = [];
  const traces: TraceEvent[] = [];
  let steps = 0;

  const getBuiltin = (name: string): ScriptValue | undefined => {
    switch (name) {
      case 'LINE':
        return makeInt(buffer.curLine);
      case 'COL':
        return makeInt(buffer.curCol);
      case 'LINE_COUNT':
      case 'LINES':
        return makeInt(buffer.lineCount());
      case 'LINE_LEN':
        return makeInt(buffer.currentLineLength());
      case 'AT_EOF':
        return makeBool(buffer.atEOF());
      case 'AT_EOL':
        return makeBool(buffer.atEOL());
      case 'AT_SOL':
        return makeBool(buffer.atSOL());
      case 'FOUND':
        return makeBool(buffer.found);
      case 'FOUND_END_COL':
        return makeInt(buffer.foundEndCol);
      case 'REPLACED':
        return makeInt(buffer.replacedCount);
      case 'CUR_CHAR':
        return makeStr(buffer.currentChar());
      case 'CUR_LINE':
        return makeStr(buffer.currentLineText());
      default:
        return undefined;
    }
  };

  const evalExpr = (e: ExprNode): ScriptValue => {
    if (e.kind === 'literal') return e.val;
    if (e.kind === 'var') {
      const b = getBuiltin(e.name);
      if (b !== undefined) return b;
      const v = vars.get(e.name);
      if (v !== undefined) return v;
      throw new Error(`Runtime Error: Undefined variable "${e.name}" at line ${e.line}, col ${e.col}`);
    }
    if (e.kind === 'unary') {
      const v = evalExpr(e.left);
      if (e.op === '-') return makeInt(-valueToInt(v));
      if (e.op === 'NOT') return makeBool(!valueToBool(v));
      throw new Error(`Runtime Error: Unknown unary operator "${e.op}"`);
    }
    if (e.kind === 'binary') {
      if (e.op === 'AND') {
        const l = evalExpr(e.left);
        return valueToBool(l) ? makeBool(valueToBool(evalExpr(e.right))) : makeBool(false);
      }
      if (e.op === 'OR') {
        const l = evalExpr(e.left);
        return valueToBool(l) ? makeBool(true) : makeBool(valueToBool(evalExpr(e.right)));
      }
      const l = evalExpr(e.left);
      const r = evalExpr(e.right);
      if (e.op === '+') {
        if (l.kind === 'str' || r.kind === 'str') {
          return makeStr(valueToString(l) + valueToString(r));
        }
        return makeInt(valueToInt(l) + valueToInt(r));
      }
      if (e.op === '-') return makeInt(valueToInt(l) - valueToInt(r));
      if (e.op === '*') return makeInt(valueToInt(l) * valueToInt(r));
      if (e.op === '/') {
        const d = valueToInt(r);
        if (d === 0) throw new Error(`Runtime Error: Division by zero at line ${e.line}, col ${e.col}`);
        return makeInt(Math.trunc(valueToInt(l) / d));
      }
      if (e.op === 'MOD') {
        const d = valueToInt(r);
        if (d === 0) throw new Error(`Runtime Error: Modulo by zero at line ${e.line}, col ${e.col}`);
        return makeInt(valueToInt(l) % d);
      }
      if (e.op === '=') {
        if (l.kind === 'str' || r.kind === 'str') return makeBool(valueToString(l) === valueToString(r));
        if (l.kind === 'bool' && r.kind === 'bool') return makeBool(l.boolVal === r.boolVal);
        return makeBool(valueToInt(l) === valueToInt(r));
      }
      if (e.op === '!=') {
        if (l.kind === 'str' || r.kind === 'str') return makeBool(valueToString(l) !== valueToString(r));
        if (l.kind === 'bool' && r.kind === 'bool') return makeBool(l.boolVal !== r.boolVal);
        return makeBool(valueToInt(l) !== valueToInt(r));
      }
      if (e.op === '<') {
        return makeBool(
          l.kind === 'str' && r.kind === 'str' ? l.strVal < r.strVal : valueToInt(l) < valueToInt(r)
        );
      }
      if (e.op === '<=') {
        return makeBool(
          l.kind === 'str' && r.kind === 'str' ? l.strVal <= r.strVal : valueToInt(l) <= valueToInt(r)
        );
      }
      if (e.op === '>') {
        return makeBool(
          l.kind === 'str' && r.kind === 'str' ? l.strVal > r.strVal : valueToInt(l) > valueToInt(r)
        );
      }
      if (e.op === '>=') {
        return makeBool(
          l.kind === 'str' && r.kind === 'str' ? l.strVal >= r.strVal : valueToInt(l) >= valueToInt(r)
        );
      }
      throw new Error(`Runtime Error: Unknown operator "${e.op}"`);
    }

    // Function call
    const fn = e.name;
    const arity = (min: number, max: number) => {
      if (e.args.length < min || e.args.length > max) {
        throw new Error(
          `Runtime Error: Function ${fn} expects ${min}..${max} argument(s) at line ${e.line}, col ${e.col}`
        );
      }
    };

    switch (fn) {
      case 'LEN':
        arity(1, 1);
        return makeInt(valueToString(evalExpr(e.args[0])).length);
      case 'UPPER':
        arity(1, 1);
        return makeStr(valueToString(evalExpr(e.args[0])).toUpperCase());
      case 'LOWER':
        arity(1, 1);
        return makeStr(valueToString(evalExpr(e.args[0])).toLowerCase());
      case 'TRIM':
        arity(1, 1);
        return makeStr(valueToString(evalExpr(e.args[0])).trim());
      case 'SUBSTR': {
        arity(2, 3);
        const s = valueToString(evalExpr(e.args[0]));
        const start = Math.max(1, valueToInt(evalExpr(e.args[1])));
        const len = e.args.length === 3 ? Math.max(0, valueToInt(evalExpr(e.args[2]))) : s.length;
        return makeStr(s.slice(start - 1, start - 1 + len));
      }
      case 'CONTAINS': {
        arity(2, 2);
        const s = valueToString(evalExpr(e.args[0]));
        const sub = valueToString(evalExpr(e.args[1]));
        return makeBool(s.includes(sub));
      }
      case 'STARTS_WITH': {
        arity(2, 2);
        const s = valueToString(evalExpr(e.args[0]));
        const p = valueToString(evalExpr(e.args[1]));
        return makeBool(s.startsWith(p));
      }
      case 'ENDS_WITH': {
        arity(2, 2);
        const s = valueToString(evalExpr(e.args[0]));
        const suf = valueToString(evalExpr(e.args[1]));
        return makeBool(s.endsWith(suf));
      }
      case 'POS': {
        arity(2, 2);
        const sub = valueToString(evalExpr(e.args[0]));
        const s = valueToString(evalExpr(e.args[1]));
        const idx = s.indexOf(sub);
        return makeInt(idx === -1 ? 0 : idx + 1);
      }
      case 'STR':
        arity(1, 1);
        return makeStr(valueToString(evalExpr(e.args[0])));
      case 'INT':
        arity(1, 1);
        return makeInt(valueToInt(evalExpr(e.args[0])));
      case 'CHR': {
        arity(1, 1);
        const code = valueToInt(evalExpr(e.args[0]));
        if (code < 0 || code > 255) {
          throw new Error(`Runtime Error: CHR code ${code} out of range [0..255] at line ${e.line}`);
        }
        return makeStr(String.fromCharCode(code));
      }
      case 'UTF8_CHR':
      case 'UCHR': {
        arity(1, 1);
        const argVal = evalExpr(e.args[0]);
        const code = parseCodePointValue(argVal);
        if (code === null) {
          throw new Error(
            `Runtime Error: Invalid UTF8_CHR code point "${valueToString(argVal)}" at line ${e.line}, col ${e.col}`
          );
        }
        if (code < 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
          throw new Error(
            `Runtime Error: UTF8_CHR code point ${code} out of valid Unicode range [0..$10FFFF, excluding surrogates] at line ${e.line}, col ${e.col}`
          );
        }
        return makeStr(String.fromCodePoint(code));
      }
      case 'ORD': {
        arity(1, 1);
        const s = valueToString(evalExpr(e.args[0]));
        return makeInt(s.length === 0 ? 0 : s.charCodeAt(0));
      }
      case 'GET_LINE':
        arity(1, 1);
        return makeStr(buffer.getLine(valueToInt(evalExpr(e.args[0]))));
      default:
        throw new Error(`Runtime Error: Unknown function "${fn}" at line ${e.line}, col ${e.col}`);
    }
  };

  const requireArgs = (cmd: string, args: ExprNode[], min: number, max: number, line: number) => {
    if (args.length < min || args.length > max) {
      throw new Error(
        `Runtime Error: Command ${cmd} expects ${min}..${max} argument(s), got ${args.length} at line ${line}`
      );
    }
  };

  const execCommand = (s: Extract<StmtNode, { kind: 'command' }>) => {
    const cmd = s.name;
    const args = s.args;
    const intArg = (idx: number, defVal = 1) =>
      idx < args.length ? valueToInt(evalExpr(args[idx])) : defVal;
    const strArg = (idx: number) => valueToString(evalExpr(args[idx]));

    switch (cmd) {
      case 'TOP':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.moveTop();
        break;
      case 'BOTTOM':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.moveBottom();
        break;
      case 'GOTO_LINE':
      case 'GOTOLINE':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.gotoLine(intArg(0));
        break;
      case 'GOTO_COL':
      case 'GOTOCOL':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.gotoCol(intArg(0));
        break;
      case 'GOTO':
        requireArgs(cmd, args, 2, 2, s.line);
        buffer.gotoPos(intArg(0), intArg(1));
        break;
      case 'MOVE_UP':
      case 'UP':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.moveUp(intArg(0, 1));
        break;
      case 'MOVE_DOWN':
      case 'DOWN':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.moveDown(intArg(0, 1));
        break;
      case 'NEXT_LINE':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.nextLine();
        break;
      case 'PREV_LINE':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.prevLine();
        break;
      case 'LINE_START':
      case 'HOME':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.lineStart();
        break;
      case 'LINE_END':
      case 'END':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.lineEnd();
        break;
      case 'MOVE_LEFT':
      case 'LEFT':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.moveLeft(intArg(0, 1));
        break;
      case 'MOVE_RIGHT':
      case 'RIGHT':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.moveRight(intArg(0, 1));
        break;
      case 'NEXT_WORD':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.nextWord(intArg(0, 1));
        break;
      case 'PREV_WORD':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.prevWord(intArg(0, 1));
        break;
      case 'SKIP_WS':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.skipWhitespace();
        break;
      case 'INSERT':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.insertText(strArg(0));
        break;
      case 'INSERT_CHAR': {
        requireArgs(cmd, args, 1, 1, s.line);
        const val = evalExpr(args[0]);
        if (val.kind === 'int') buffer.insertChar(String.fromCharCode(val.intVal & 0xff));
        else {
          const strVal = valueToString(val);
          const cp = strVal.codePointAt(0);
          if (cp !== undefined) buffer.insertText(String.fromCodePoint(cp));
        }
        break;
      }
      case 'NEWLINE':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.insertNewline();
        break;
      case 'INSERT_LINE':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.insertLineBelow(strArg(0));
        break;
      case 'PREPEND_LINE':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.prependLineAbove(strArg(0));
        break;
      case 'APPEND_LINE':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.appendLineToEnd(strArg(0));
        break;
      case 'DELETE_CHAR':
      case 'DEL_CHAR':
      case 'DELETE':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.deleteCharsForward(intArg(0, 1));
        break;
      case 'BACKSPACE':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.backspaceChars(intArg(0, 1));
        break;
      case 'DELETE_LINE':
        requireArgs(cmd, args, 0, 1, s.line);
        buffer.deleteLines(intArg(0, 1));
        break;
      case 'CLEAR_LINE':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.clearLine();
        break;
      case 'TRIM_LINE':
        requireArgs(cmd, args, 0, 0, s.line);
        buffer.trimCurrentLine();
        break;
      case 'FIND':
      case 'FIND_NEXT':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.findForward(strArg(0));
        break;
      case 'FIND_PREV':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.findBackward(strArg(0));
        break;
      case 'FIND_IN_LINE':
        requireArgs(cmd, args, 1, 1, s.line);
        buffer.findInLine(strArg(0));
        break;
      case 'REPLACE':
        requireArgs(cmd, args, 2, 2, s.line);
        buffer.replaceNext(strArg(0), strArg(1));
        break;
      case 'REPLACE_ALL':
        requireArgs(cmd, args, 2, 2, s.line);
        buffer.replaceAll(strArg(0), strArg(1));
        break;
      case 'REPLACE_LINE':
        requireArgs(cmd, args, 2, 2, s.line);
        buffer.replaceInLine(strArg(0), strArg(1));
        break;
      default:
        throw new Error(`Runtime Error: Unknown command "${cmd}" at line ${s.line}, col ${s.col}`);
    }
  };

  const execBlock = (stmts: StmtNode[]): FlowSignal => {
    for (const s of stmts) {
      const sig = execStmt(s);
      if (sig !== 'none') return sig;
    }
    return 'none';
  };

  const execStmt = (s: StmtNode): FlowSignal => {
    steps += 1;
    if (steps > maxSteps) {
      throw new Error(`Runtime Error: Execution step limit (${maxSteps}) exceeded at line ${s.line}`);
    }
    const entryStep = steps;
    const label =
      s.kind === 'command'
        ? s.name
        : s.kind === 'assign'
          ? `SET ${s.name}`
          : s.kind.toUpperCase();

    if (traceEnabled && traces.length < 250) {
      traces.push({
        step: entryStep,
        scriptLine: s.line,
        statement: label,
        bufLine: buffer.curLine,
        bufCol: buffer.curCol,
      });
    }

    if (s.kind === 'break') return 'break';
    if (s.kind === 'continue') return 'continue';
    if (s.kind === 'assign') {
      vars.set(s.name, evalExpr(s.expr));
    } else if (s.kind === 'print') {
      logs.push(valueToString(evalExpr(s.expr)));
    } else if (s.kind === 'command') {
      execCommand(s);
    } else if (s.kind === 'if') {
      for (const b of s.branches) {
        if (valueToBool(evalExpr(b.cond))) {
          return execBlock(b.body);
        }
      }
      if (s.elseBody.length > 0) {
        return execBlock(s.elseBody);
      }
    } else if (s.kind === 'while') {
      while (valueToBool(evalExpr(s.cond))) {
        const sig = execBlock(s.body);
        if (sig === 'break') break;
        steps += 1;
        if (steps > maxSteps) {
          throw new Error(`Runtime Error: Execution step limit (${maxSteps}) exceeded in WHILE loop at line ${s.line}`);
        }
      }
    } else if (s.kind === 'for') {
      const startV = valueToInt(evalExpr(s.startExpr));
      const endV = valueToInt(evalExpr(s.endExpr));
      const stepV = s.stepExpr ? valueToInt(evalExpr(s.stepExpr)) : startV <= endV ? 1 : -1;
      if (stepV === 0) throw new Error(`Runtime Error: FOR loop STEP cannot be 0 at line ${s.line}`);
      let curV = startV;
      while ((stepV > 0 && curV <= endV) || (stepV < 0 && curV >= endV)) {
        vars.set(s.name, makeInt(curV));
        const sig = execBlock(s.body);
        if (sig === 'break') break;
        curV += stepV;
        steps += 1;
        if (steps > maxSteps) {
          throw new Error(`Runtime Error: Execution step limit (${maxSteps}) exceeded in FOR loop at line ${s.line}`);
        }
      }
    } else if (s.kind === 'repeat') {
      const count = valueToInt(evalExpr(s.countExpr));
      for (let i = 1; i <= count; i++) {
        const sig = execBlock(s.body);
        if (sig === 'break') break;
        steps += 1;
        if (steps > maxSteps) {
          throw new Error(`Runtime Error: Execution step limit (${maxSteps}) exceeded in REPEAT loop at line ${s.line}`);
        }
      }
    } else if (s.kind === 'foreach_line') {
      let lineIdx = 1;
      while (lineIdx <= buffer.lineCount()) {
        buffer.gotoPos(lineIdx, 1);
        const before = buffer.lineCount();
        const sig = execBlock(s.body);
        if (sig === 'break') break;
        const delta = buffer.lineCount() - before;
        lineIdx = Math.max(1, lineIdx + 1 + delta);
        steps += 1;
        if (steps > maxSteps) {
          throw new Error(`Runtime Error: Execution step limit (${maxSteps}) exceeded in FOREACH_LINE loop at line ${s.line}`);
        }
      }
    }

    return 'none';
  };

  try {
    const tokens = tokenize(scriptSource);
    const parser = new Parser(tokens);
    const ast = parser.parseProgram();
    execBlock(ast);

    const varObj: Record<string, string> = {};
    vars.forEach((v, k) => {
      varObj[k] = valueToString(v);
    });

    return {
      outputText: buffer.asString(),
      lines: [...buffer.lines],
      cursorLine: buffer.curLine,
      cursorCol: buffer.curCol,
      found: buffer.found,
      foundEndCol: buffer.foundEndCol,
      replacedCount: buffer.replacedCount,
      stepsExecuted: steps,
      logs,
      traces,
      variables: varObj,
      error: null,
    };
  } catch (err) {
    const varObj: Record<string, string> = {};
    vars.forEach((v, k) => {
      varObj[k] = valueToString(v);
    });
    return {
      outputText: buffer.asString(),
      lines: [...buffer.lines],
      cursorLine: buffer.curLine,
      cursorCol: buffer.curCol,
      found: buffer.found,
      foundEndCol: buffer.foundEndCol,
      replacedCount: buffer.replacedCount,
      stepsExecuted: steps,
      logs,
      traces,
      variables: varObj,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
