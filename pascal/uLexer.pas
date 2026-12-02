unit uLexer;

{$mode objfpc}{$H+}

interface

uses
  SysUtils, uAST;

type
  ELexerError = class(Exception);
  TTokenArray = array of TToken;

function Tokenize(const Source: string): TTokenArray;

implementation

function KeywordOrIdent(const WordStr: string): TTokenKind;
var
  U: string;
begin
  U := UpperCase(WordStr);
  if U = 'SET' then Result := tkKwSet
  else if U = 'LET' then Result := tkKwLet
  else if U = 'IF' then Result := tkKwIf
  else if U = 'THEN' then Result := tkKwThen
  else if (U = 'ELSEIF') or (U = 'ELIF') then Result := tkKwElseIf
  else if U = 'ELSE' then Result := tkKwElse
  else if U = 'ENDIF' then Result := tkKwEndIf
  else if U = 'WHILE' then Result := tkKwWhile
  else if U = 'DO' then Result := tkKwDo
  else if U = 'ENDWHILE' then Result := tkKwEndWhile
  else if U = 'FOR' then Result := tkKwFor
  else if U = 'TO' then Result := tkKwTo
  else if U = 'STEP' then Result := tkKwStep
  else if U = 'ENDFOR' then Result := tkKwEndFor
  else if U = 'REPEAT' then Result := tkKwRepeat
  else if U = 'TIMES' then Result := tkKwTimes
  else if U = 'ENDREPEAT' then Result := tkKwEndRepeat
  else if U = 'FOREACH_LINE' then Result := tkKwForEachLine
  else if U = 'ENDFOREACH' then Result := tkKwEndForEach
  else if U = 'BREAK' then Result := tkKwBreak
  else if U = 'CONTINUE' then Result := tkKwContinue
  else if U = 'AND' then Result := tkKwAnd
  else if U = 'OR' then Result := tkKwOr
  else if U = 'NOT' then Result := tkKwNot
  else if U = 'MOD' then Result := tkKwMod
  else if U = 'TRUE' then Result := tkKwTrue
  else if U = 'FALSE' then Result := tkKwFalse
  else if U = 'PRINT' then Result := tkKwPrint
  else Result := tkIdent;
end;

function Tokenize(const Source: string): TTokenArray;
var
  I, Len, Line, Col, StartCol: Integer;
  Count: Integer;
  Ch, QuoteCh: Char;
  Buf: string;

  procedure AddToken(Kind: TTokenKind; const Lexeme: string; TLine, TCol: Integer; IntVal: Int64 = 0);
  begin
    SetLength(Result, Count + 1);
    Result[Count].Kind := Kind;
    Result[Count].Lexeme := Lexeme;
    Result[Count].Line := TLine;
    Result[Count].Col := TCol;
    Result[Count].IntVal := IntVal;
    Inc(Count);
  end;

begin
  Result := nil;
  Count := 0;
  I := 1;
  Len := Length(Source);
  Line := 1;
  Col := 1;

  while I <= Len do
  begin
    Ch := Source[I];

    // Carriage return
    if Ch = #13 then
    begin
      Inc(I);
      if (I <= Len) and (Source[I] = #10) then
        Inc(I);
      AddToken(tkNewline, '\n', Line, Col);
      Inc(Line);
      Col := 1;
      Continue;
    end;

    if Ch = #10 then
    begin
      AddToken(tkNewline, '\n', Line, Col);
      Inc(I);
      Inc(Line);
      Col := 1;
      Continue;
    end;

    // Semicolon statement separator acts like newline
    if Ch = ';' then
    begin
      AddToken(tkNewline, ';', Line, Col);
      Inc(I);
      Inc(Col);
      Continue;
    end;

    // Whitespace
    if Ch in [' ', #9] then
    begin
      Inc(I);
      Inc(Col);
      Continue;
    end;

    // Comments (# or //)
    if (Ch = '#') or ((Ch = '/') and (I < Len) and (Source[I + 1] = '/')) then
    begin
      while (I <= Len) and not (Source[I] in [#10, #13]) do
      begin
        Inc(I);
        Inc(Col);
      end;
      Continue;
    end;

    // String literals ("..." or '...')
    if (Ch = '"') or (Ch = '''') then
    begin
      QuoteCh := Ch;
      StartCol := Col;
      Inc(I);
      Inc(Col);
      Buf := '';
      while (I <= Len) and (Source[I] <> QuoteCh) do
      begin
        if Source[I] in [#10, #13] then
          raise ELexerError.CreateFmt('Unterminated string literal at line %d, col %d', [Line, StartCol]);
        if Source[I] = '\' then
        begin
          Inc(I);
          Inc(Col);
          if I > Len then
            raise ELexerError.CreateFmt('Unterminated escape sequence at line %d, col %d', [Line, Col]);
          case Source[I] of
            'n': Buf := Buf + #10;
            'r': Buf := Buf + #13;
            't': Buf := Buf + #9;
            '\': Buf := Buf + '\';
            '"': Buf := Buf + '"';
            '''': Buf := Buf + '''';
          else
            Buf := Buf + Source[I];
          end;
        end
        else
          Buf := Buf + Source[I];
        Inc(I);
        Inc(Col);
      end;
      if I > Len then
        raise ELexerError.CreateFmt('Unterminated string literal at line %d, col %d', [Line, StartCol]);
      Inc(I);
      Inc(Col);
      AddToken(tkStrLit, Buf, Line, StartCol);
      Continue;
    end;

    // Numbers
    if Ch in ['0'..'9'] then
    begin
      StartCol := Col;
      Buf := '';
      while (I <= Len) and (Source[I] in ['0'..'9']) do
      begin
        Buf := Buf + Source[I];
        Inc(I);
        Inc(Col);
      end;
      AddToken(tkIntLit, Buf, Line, StartCol, StrToInt64(Buf));
      Continue;
    end;

    // Identifiers and keywords
    if Ch in ['A'..'Z', 'a'..'z', '_'] then
    begin
      StartCol := Col;
      Buf := '';
      while (I <= Len) and (Source[I] in ['A'..'Z', 'a'..'z', '0'..'9', '_']) do
      begin
        Buf := Buf + Source[I];
        Inc(I);
        Inc(Col);
      end;
      AddToken(KeywordOrIdent(Buf), Buf, Line, StartCol);
      Continue;
    end;

    // Two-char operators
    if (Ch = '!') and (I < Len) and (Source[I + 1] = '=') then
    begin
      AddToken(tkNeq, '!=', Line, Col);
      Inc(I, 2);
      Inc(Col, 2);
      Continue;
    end;
    if (Ch = '<') and (I < Len) and (Source[I + 1] = '>') then
    begin
      AddToken(tkNeq, '<>', Line, Col);
      Inc(I, 2);
      Inc(Col, 2);
      Continue;
    end;
    if (Ch = '<') and (I < Len) and (Source[I + 1] = '=') then
    begin
      AddToken(tkLte, '<=', Line, Col);
      Inc(I, 2);
      Inc(Col, 2);
      Continue;
    end;
    if (Ch = '>') and (I < Len) and (Source[I + 1] = '=') then
    begin
      AddToken(tkGte, '>=', Line, Col);
      Inc(I, 2);
      Inc(Col, 2);
      Continue;
    end;
    if (Ch = '=') and (I < Len) and (Source[I + 1] = '=') then
    begin
      AddToken(tkEq, '==', Line, Col);
      Inc(I, 2);
      Inc(Col, 2);
      Continue;
    end;

    // Single-char tokens
    case Ch of
      '=': AddToken(tkAssign, '=', Line, Col);
      '+': AddToken(tkPlus, '+', Line, Col);
      '-': AddToken(tkMinus, '-', Line, Col);
      '*': AddToken(tkStar, '*', Line, Col);
      '/': AddToken(tkSlash, '/', Line, Col);
      '<': AddToken(tkLt, '<', Line, Col);
      '>': AddToken(tkGt, '>', Line, Col);
      '(': AddToken(tkLParen, '(', Line, Col);
      ')': AddToken(tkRParen, ')', Line, Col);
      ',': AddToken(tkComma, ',', Line, Col);
    else
      raise ELexerError.CreateFmt('Unexpected character "%s" at line %d, col %d', [Ch, Line, Col]);
    end;
    Inc(I);
    Inc(Col);
  end;

  AddToken(tkEOF, '', Line, Col);
end;

end.
