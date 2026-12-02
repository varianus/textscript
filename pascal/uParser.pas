unit uParser;

{$mode objfpc}{$H+}

interface

uses
  SysUtils, uAST, uLexer;

type
  EParserError = class(Exception);

  TParser = class
  private
    FTokens: TTokenArray;
    FPos: Integer;
    function Peek(Offset: Integer = 0): TToken;
    function Advance: TToken;
    function Match(Kind: TTokenKind): Boolean;
    procedure Expect(Kind: TTokenKind; const Msg: string);
    procedure SkipNewlines;
    function IsAtBlockEnd(const StopKinds: array of TTokenKind): Boolean;

    function ParseBlock(const StopKinds: array of TTokenKind): TStmtArray;
    function ParseStatement: TStmt;
    function ParseSet: TStmt;
    function ParseIf: TStmt;
    function ParseWhile: TStmt;
    function ParseFor: TStmt;
    function ParseRepeat: TStmt;
    function ParseForEachLine: TStmt;
    function ParsePrint: TStmt;
    function ParseCommand: TStmt;

    function ParseExpression: TExpr;
    function ParseOr: TExpr;
    function ParseAnd: TExpr;
    function ParseEquality: TExpr;
    function ParseComparison: TExpr;
    function ParseTerm: TExpr;
    function ParseFactor: TExpr;
    function ParseUnary: TExpr;
    function ParsePrimary: TExpr;
  public
    constructor Create(const Tokens: TTokenArray);
    function ParseProgram: TStmtArray;
  end;

implementation

constructor TParser.Create(const Tokens: TTokenArray);
begin
  inherited Create;
  FTokens := Tokens;
  FPos := 0;
end;

function TParser.Peek(Offset: Integer): TToken;
var
  Idx: Integer;
begin
  Idx := FPos + Offset;
  if (Idx >= 0) and (Idx <= High(FTokens)) then
    Result := FTokens[Idx]
  else
    Result := FTokens[High(FTokens)];
end;

function TParser.Advance: TToken;
begin
  Result := Peek(0);
  if FPos < High(FTokens) then
    Inc(FPos);
end;

function TParser.Match(Kind: TTokenKind): Boolean;
begin
  if Peek.Kind = Kind then
  begin
    Advance;
    Result := True;
  end
  else
    Result := False;
end;

procedure TParser.Expect(Kind: TTokenKind; const Msg: string);
var
  T: TToken;
begin
  T := Peek;
  if T.Kind <> Kind then
    raise EParserError.CreateFmt('%s (got "%s" at line %d, col %d)', [Msg, T.Lexeme, T.Line, T.Col]);
  Advance;
end;

procedure TParser.SkipNewlines;
begin
  while Peek.Kind = tkNewline do
    Advance;
end;

function TParser.IsAtBlockEnd(const StopKinds: array of TTokenKind): Boolean;
var
  K: TTokenKind;
  I: Integer;
begin
  K := Peek.Kind;
  if K = tkEOF then
  begin
    Result := True;
    Exit;
  end;
  for I := 0 to High(StopKinds) do
    if K = StopKinds[I] then
    begin
      Result := True;
      Exit;
    end;
  Result := False;
end;

function TParser.ParseProgram: TStmtArray;
begin
  Result := ParseBlock([tkEOF]);
end;

function TParser.ParseBlock(const StopKinds: array of TTokenKind): TStmtArray;
var
  Count: Integer;
  S: TStmt;
begin
  Result := nil;
  Count := 0;
  SkipNewlines;
  while not IsAtBlockEnd(StopKinds) do
  begin
    S := ParseStatement;
    SetLength(Result, Count + 1);
    Result[Count] := S;
    Inc(Count);
    if (Peek.Kind <> tkEOF) and not IsAtBlockEnd(StopKinds) then
    begin
      if Peek.Kind = tkNewline then
        SkipNewlines
      else
        raise EParserError.CreateFmt('Expected newline after statement (got "%s" at line %d, col %d)',
          [Peek.Lexeme, Peek.Line, Peek.Col]);
    end
    else
      SkipNewlines;
  end;
end;

function TParser.ParseStatement: TStmt;
var
  T: TToken;
begin
  T := Peek;
  case T.Kind of
    tkKwSet, tkKwLet: Result := ParseSet;
    tkKwIf: Result := ParseIf;
    tkKwWhile: Result := ParseWhile;
    tkKwFor: Result := ParseFor;
    tkKwRepeat: Result := ParseRepeat;
    tkKwForEachLine: Result := ParseForEachLine;
    tkKwPrint: Result := ParsePrint;
    tkKwBreak:
      begin
        Advance;
        Result := TStmt.Create;
        Result.Kind := skBreak;
        Result.Line := T.Line;
        Result.Col := T.Col;
      end;
    tkKwContinue:
      begin
        Advance;
        Result := TStmt.Create;
        Result.Kind := skContinue;
        Result.Line := T.Line;
        Result.Col := T.Col;
      end;
    tkIdent: Result := ParseCommand;
  else
    raise EParserError.CreateFmt('Unexpected token "%s" at line %d, col %d', [T.Lexeme, T.Line, T.Col]);
  end;
end;

function TParser.ParseSet: TStmt;
var
  Kw, NameTok: TToken;
begin
  Kw := Advance;
  NameTok := Peek;
  if NameTok.Kind <> tkIdent then
    raise EParserError.CreateFmt('Expected variable name after %s at line %d, col %d',
      [Kw.Lexeme, NameTok.Line, NameTok.Col]);
  Advance;
  Expect(tkAssign, 'Expected "=" in variable assignment');
  Result := TStmt.Create;
  Result.Kind := skAssign;
  Result.Line := Kw.Line;
  Result.Col := Kw.Col;
  Result.Name := UpperCase(NameTok.Lexeme);
  SetLength(Result.Args, 1);
  Result.Args[0] := ParseExpression;
end;

function TParser.ParseIf: TStmt;
var
  IfTok: TToken;
  BranchCount: Integer;
begin
  IfTok := Advance; // IF
  Result := TStmt.Create;
  Result.Kind := skIf;
  Result.Line := IfTok.Line;
  Result.Col := IfTok.Col;

  BranchCount := 1;
  SetLength(Result.Branches, BranchCount);
  Result.Branches[0].Condition := ParseExpression;
  Expect(tkKwThen, 'Expected THEN after IF condition');
  Result.Branches[0].Body := ParseBlock([tkKwElseIf, tkKwElse, tkKwEndIf]);

  while Match(tkKwElseIf) do
  begin
    Inc(BranchCount);
    SetLength(Result.Branches, BranchCount);
    Result.Branches[BranchCount - 1].Condition := ParseExpression;
    Expect(tkKwThen, 'Expected THEN after ELSEIF condition');
    Result.Branches[BranchCount - 1].Body := ParseBlock([tkKwElseIf, tkKwElse, tkKwEndIf]);
  end;

  if Match(tkKwElse) then
    Result.ElseBody := ParseBlock([tkKwEndIf]);

  Expect(tkKwEndIf, 'Expected ENDIF to close IF block');
end;

function TParser.ParseWhile: TStmt;
var
  WTok: TToken;
begin
  WTok := Advance; // WHILE
  Result := TStmt.Create;
  Result.Kind := skWhile;
  Result.Line := WTok.Line;
  Result.Col := WTok.Col;
  Result.Cond := ParseExpression;
  Expect(tkKwDo, 'Expected DO after WHILE condition');
  Result.Body := ParseBlock([tkKwEndWhile]);
  Expect(tkKwEndWhile, 'Expected ENDWHILE to close WHILE loop');
end;

function TParser.ParseFor: TStmt;
var
  FTok, VarTok: TToken;
begin
  FTok := Advance; // FOR
  VarTok := Peek;
  if VarTok.Kind <> tkIdent then
    raise EParserError.CreateFmt('Expected loop variable after FOR at line %d, col %d',
      [VarTok.Line, VarTok.Col]);
  Advance;
  Expect(tkAssign, 'Expected "=" in FOR loop');
  Result := TStmt.Create;
  Result.Kind := skFor;
  Result.Line := FTok.Line;
  Result.Col := FTok.Col;
  Result.Name := UpperCase(VarTok.Lexeme);
  Result.StartExpr := ParseExpression;
  Expect(tkKwTo, 'Expected TO in FOR loop');
  Result.EndExpr := ParseExpression;
  if Match(tkKwStep) then
    Result.StepExpr := ParseExpression;
  Expect(tkKwDo, 'Expected DO in FOR loop');
  Result.Body := ParseBlock([tkKwEndFor]);
  Expect(tkKwEndFor, 'Expected ENDFOR to close FOR loop');
end;

function TParser.ParseRepeat: TStmt;
var
  RTok: TToken;
begin
  RTok := Advance; // REPEAT
  Result := TStmt.Create;
  Result.Kind := skRepeat;
  Result.Line := RTok.Line;
  Result.Col := RTok.Col;
  Result.StartExpr := ParseExpression;
  Expect(tkKwTimes, 'Expected TIMES after REPEAT count');
  Result.Body := ParseBlock([tkKwEndRepeat]);
  Expect(tkKwEndRepeat, 'Expected ENDREPEAT to close REPEAT loop');
end;

function TParser.ParseForEachLine: TStmt;
var
  FTok: TToken;
begin
  FTok := Advance; // FOREACH_LINE
  Result := TStmt.Create;
  Result.Kind := skForEachLine;
  Result.Line := FTok.Line;
  Result.Col := FTok.Col;
  if Peek.Kind = tkKwDo then
    Advance;
  Result.Body := ParseBlock([tkKwEndForEach]);
  Expect(tkKwEndForEach, 'Expected ENDFOREACH to close FOREACH_LINE loop');
end;

function TParser.ParsePrint: TStmt;
var
  PTok: TToken;
begin
  PTok := Advance; // PRINT
  Result := TStmt.Create;
  Result.Kind := skPrint;
  Result.Line := PTok.Line;
  Result.Col := PTok.Col;
  SetLength(Result.Args, 1);
  Result.Args[0] := ParseExpression;
end;

function TParser.ParseCommand: TStmt;
var
  CmdTok: TToken;
  ArgCount: Integer;
begin
  CmdTok := Advance;
  Result := TStmt.Create;
  Result.Kind := skCommand;
  Result.Line := CmdTok.Line;
  Result.Col := CmdTok.Col;
  Result.Name := UpperCase(CmdTok.Lexeme);
  ArgCount := 0;

  // Check if there are arguments before newline/EOF/block-end
  if not (Peek.Kind in [tkNewline, tkEOF, tkKwEndIf, tkKwElseIf, tkKwElse,
    tkKwEndWhile, tkKwEndFor, tkKwEndRepeat, tkKwEndForEach]) then
  begin
    repeat
      SetLength(Result.Args, ArgCount + 1);
      Result.Args[ArgCount] := ParseExpression;
      Inc(ArgCount);
    until not Match(tkComma);
  end;
end;

function TParser.ParseExpression: TExpr;
begin
  Result := ParseOr;
end;

function TParser.ParseOr: TExpr;
var
  OpTok: TToken;
  Node: TExpr;
begin
  Result := ParseAnd;
  while Peek.Kind = tkKwOr do
  begin
    OpTok := Advance;
    Node := TExpr.Create;
    Node.Kind := ekBinary;
    Node.Line := OpTok.Line;
    Node.Col := OpTok.Col;
    Node.Op := 'OR';
    Node.Left := Result;
    Node.Right := ParseAnd;
    Result := Node;
  end;
end;

function TParser.ParseAnd: TExpr;
var
  OpTok: TToken;
  Node: TExpr;
begin
  Result := ParseEquality;
  while Peek.Kind = tkKwAnd do
  begin
    OpTok := Advance;
    Node := TExpr.Create;
    Node.Kind := ekBinary;
    Node.Line := OpTok.Line;
    Node.Col := OpTok.Col;
    Node.Op := 'AND';
    Node.Left := Result;
    Node.Right := ParseEquality;
    Result := Node;
  end;
end;

function TParser.ParseEquality: TExpr;
var
  OpTok: TToken;
  Node: TExpr;
begin
  Result := ParseComparison;
  while Peek.Kind in [tkAssign, tkEq, tkNeq] do
  begin
    OpTok := Advance;
    Node := TExpr.Create;
    Node.Kind := ekBinary;
    Node.Line := OpTok.Line;
    Node.Col := OpTok.Col;
    if OpTok.Kind = tkNeq then
      Node.Op := '!='
    else
      Node.Op := '=';
    Node.Left := Result;
    Node.Right := ParseComparison;
    Result := Node;
  end;
end;

function TParser.ParseComparison: TExpr;
var
  OpTok: TToken;
  Node: TExpr;
begin
  Result := ParseTerm;
  while Peek.Kind in [tkLt, tkLte, tkGt, tkGte] do
  begin
    OpTok := Advance;
    Node := TExpr.Create;
    Node.Kind := ekBinary;
    Node.Line := OpTok.Line;
    Node.Col := OpTok.Col;
    Node.Op := OpTok.Lexeme;
    Node.Left := Result;
    Node.Right := ParseTerm;
    Result := Node;
  end;
end;

function TParser.ParseTerm: TExpr;
var
  OpTok: TToken;
  Node: TExpr;
begin
  Result := ParseFactor;
  while Peek.Kind in [tkPlus, tkMinus] do
  begin
    OpTok := Advance;
    Node := TExpr.Create;
    Node.Kind := ekBinary;
    Node.Line := OpTok.Line;
    Node.Col := OpTok.Col;
    Node.Op := OpTok.Lexeme;
    Node.Left := Result;
    Node.Right := ParseFactor;
    Result := Node;
  end;
end;

function TParser.ParseFactor: TExpr;
var
  OpTok: TToken;
  Node: TExpr;
begin
  Result := ParseUnary;
  while Peek.Kind in [tkStar, tkSlash, tkKwMod] do
  begin
    OpTok := Advance;
    Node := TExpr.Create;
    Node.Kind := ekBinary;
    Node.Line := OpTok.Line;
    Node.Col := OpTok.Col;
    if OpTok.Kind = tkKwMod then
      Node.Op := 'MOD'
    else
      Node.Op := OpTok.Lexeme;
    Node.Left := Result;
    Node.Right := ParseUnary;
    Result := Node;
  end;
end;

function TParser.ParseUnary: TExpr;
var
  OpTok: TToken;
begin
  if Peek.Kind in [tkMinus, tkKwNot] then
  begin
    OpTok := Advance;
    Result := TExpr.Create;
    Result.Kind := ekUnary;
    Result.Line := OpTok.Line;
    Result.Col := OpTok.Col;
    if OpTok.Kind = tkKwNot then
      Result.Op := 'NOT'
    else
      Result.Op := '-';
    Result.Left := ParseUnary;
  end
  else
    Result := ParsePrimary;
end;

function TParser.ParsePrimary: TExpr;
var
  T: TToken;
  ArgCount: Integer;
begin
  T := Peek;
  case T.Kind of
    tkIntLit:
      begin
        Advance;
        Result := TExpr.Create;
        Result.Kind := ekLiteral;
        Result.Line := T.Line;
        Result.Col := T.Col;
        Result.LitVal := MakeInt(T.IntVal);
      end;
    tkStrLit:
      begin
        Advance;
        Result := TExpr.Create;
        Result.Kind := ekLiteral;
        Result.Line := T.Line;
        Result.Col := T.Col;
        Result.LitVal := MakeStr(T.Lexeme);
      end;
    tkKwTrue:
      begin
        Advance;
        Result := TExpr.Create;
        Result.Kind := ekLiteral;
        Result.Line := T.Line;
        Result.Col := T.Col;
        Result.LitVal := MakeBool(True);
      end;
    tkKwFalse:
      begin
        Advance;
        Result := TExpr.Create;
        Result.Kind := ekLiteral;
        Result.Line := T.Line;
        Result.Col := T.Col;
        Result.LitVal := MakeBool(False);
      end;
    tkLParen:
      begin
        Advance;
        Result := ParseExpression;
        Expect(tkRParen, 'Expected ")" after expression');
      end;
    tkIdent:
      begin
        Advance;
        if Match(tkLParen) then
        begin
          Result := TExpr.Create;
          Result.Kind := ekCall;
          Result.Line := T.Line;
          Result.Col := T.Col;
          Result.Name := UpperCase(T.Lexeme);
          ArgCount := 0;
          if Peek.Kind <> tkRParen then
          begin
            repeat
              SetLength(Result.Args, ArgCount + 1);
              Result.Args[ArgCount] := ParseExpression;
              Inc(ArgCount);
            until not Match(tkComma);
          end;
          Expect(tkRParen, 'Expected ")" after function arguments');
        end
        else
        begin
          Result := TExpr.Create;
          Result.Kind := ekVar;
          Result.Line := T.Line;
          Result.Col := T.Col;
          Result.Name := UpperCase(T.Lexeme);
        end;
      end;
  else
    raise EParserError.CreateFmt('Unexpected expression token "%s" at line %d, col %d',
      [T.Lexeme, T.Line, T.Col]);
  end;
end;

end.
