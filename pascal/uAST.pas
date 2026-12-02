unit uAST;

{$mode objfpc}{$H+}

interface

uses
  SysUtils, Classes;

type
  TValueKind = (vkInt, vkStr, vkBool);

  TScriptValue = record
    Kind: TValueKind;
    IntVal: Int64;
    StrVal: string;
    BoolVal: Boolean;
  end;

  TTokenKind = (
    tkEOF, tkNewline,
    tkIdent, tkIntLit, tkStrLit,
    tkAssign, // =
    tkPlus, tkMinus, tkStar, tkSlash,
    tkEq, tkNeq, tkLt, tkLte, tkGt, tkGte,
    tkLParen, tkRParen, tkComma,
    // Keywords
    tkKwSet, tkKwLet,
    tkKwIf, tkKwThen, tkKwElseIf, tkKwElse, tkKwEndIf,
    tkKwWhile, tkKwDo, tkKwEndWhile,
    tkKwFor, tkKwTo, tkKwStep, tkKwEndFor,
    tkKwRepeat, tkKwTimes, tkKwEndRepeat,
    tkKwForEachLine, tkKwEndForEach,
    tkKwBreak, tkKwContinue,
    tkKwAnd, tkKwOr, tkKwNot, tkKwMod,
    tkKwTrue, tkKwFalse,
    tkKwPrint
  );

  TToken = record
    Kind: TTokenKind;
    Lexeme: string;
    IntVal: Int64;
    Line: Integer;
    Col: Integer;
  end;

  TExprKind = (
    ekLiteral,
    ekVar,
    ekUnary,
    ekBinary,
    ekCall
  );

  TExpr = class
  public
    Kind: TExprKind;
    Line: Integer;
    Col: Integer;
    LitVal: TScriptValue;
    Name: string;
    Op: string;
    Left: TExpr;
    Right: TExpr;
    Args: array of TExpr;
    destructor Destroy; override;
  end;

  TStmtKind = (
    skCommand,
    skAssign,
    skIf,
    skWhile,
    skFor,
    skRepeat,
    skForEachLine,
    skBreak,
    skContinue,
    skPrint
  );

  TStmt = class;
  TStmtArray = array of TStmt;

  TIfBranch = record
    Condition: TExpr;
    Body: TStmtArray;
  end;

  TStmt = class
  public
    Kind: TStmtKind;
    Line: Integer;
    Col: Integer;
    Name: string; // command name or variable name
    Args: array of TExpr;
    Branches: array of TIfBranch;
    ElseBody: TStmtArray;
    Cond: TExpr;
    StartExpr: TExpr;
    EndExpr: TExpr;
    StepExpr: TExpr;
    Body: TStmtArray;
    destructor Destroy; override;
  end;

function MakeInt(V: Int64): TScriptValue;
function MakeStr(const V: string): TScriptValue;
function MakeBool(V: Boolean): TScriptValue;
function ValueToString(const V: TScriptValue): string;
function ValueToInt(const V: TScriptValue): Int64;
function ValueToBool(const V: TScriptValue): Boolean;

implementation

function MakeInt(V: Int64): TScriptValue;
begin
  Result.Kind := vkInt;
  Result.IntVal := V;
  Result.StrVal := '';
  Result.BoolVal := V <> 0;
end;

function MakeStr(const V: string): TScriptValue;
begin
  Result.Kind := vkStr;
  Result.StrVal := V;
  Result.IntVal := 0;
  Result.BoolVal := V <> '';
end;

function MakeBool(V: Boolean): TScriptValue;
begin
  Result.Kind := vkBool;
  Result.BoolVal := V;
  Result.IntVal := Ord(V);
  Result.StrVal := '';
end;

function ValueToString(const V: TScriptValue): string;
begin
  case V.Kind of
    vkInt: Result := IntToStr(V.IntVal);
    vkStr: Result := V.StrVal;
    vkBool: if V.BoolVal then Result := 'true' else Result := 'false';
  end;
end;

function ValueToInt(const V: TScriptValue): Int64;
begin
  case V.Kind of
    vkInt: Result := V.IntVal;
    vkBool: Result := Ord(V.BoolVal);
    vkStr: Result := StrToInt64Def(Trim(V.StrVal), 0);
  end;
end;

function ValueToBool(const V: TScriptValue): Boolean;
begin
  case V.Kind of
    vkBool: Result := V.BoolVal;
    vkInt: Result := V.IntVal <> 0;
    vkStr: Result := V.StrVal <> '';
  end;
end;

destructor TExpr.Destroy;
var
  I: Integer;
begin
  Left.Free;
  Right.Free;
  for I := 0 to High(Args) do
    Args[I].Free;
  inherited Destroy;
end;

destructor TStmt.Destroy;
var
  I, J: Integer;
begin
  for I := 0 to High(Args) do
    Args[I].Free;
  for I := 0 to High(Branches) do
  begin
    Branches[I].Condition.Free;
    for J := 0 to High(Branches[I].Body) do
      Branches[I].Body[J].Free;
  end;
  for I := 0 to High(ElseBody) do
    ElseBody[I].Free;
  Cond.Free;
  StartExpr.Free;
  EndExpr.Free;
  StepExpr.Free;
  for I := 0 to High(Body) do
    Body[I].Free;
  inherited Destroy;
end;

end.
