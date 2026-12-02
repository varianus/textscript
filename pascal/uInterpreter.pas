unit uInterpreter;

{$mode objfpc}{$H+}

interface

uses
  SysUtils, Classes, StrUtils, uAST, uBuffer;

type
  ERuntimeError = class(Exception);
  TFlowSignal = (fsNone, fsBreak, fsContinue);
  TPrintCallback = procedure(const Msg: string) of object;
  TTraceCallback = procedure(Line, Col: Integer; const StmtName: string; BufLine, BufCol: Integer) of object;

  TVarEntry = record
    Name: string;
    Value: TScriptValue;
  end;

  TInterpreter = class
  private
    FBuffer: TTextBuffer;
    FVars: array of TVarEntry;
    FMaxSteps: Int64;
    FSteps: Int64;
    FTrace: Boolean;
    FOutput: TStringList;
    FOnPrint: TPrintCallback;
    FOnTrace: TTraceCallback;

    function GetVar(const Name: string; out Val: TScriptValue): Boolean;
    procedure SetVar(const Name: string; const Val: TScriptValue);
    function GetBuiltinVar(const Name: string; out Val: TScriptValue): Boolean;

    function EvalExpr(E: TExpr): TScriptValue;
    function EvalCall(E: TExpr): TScriptValue;
    function EvalBinary(E: TExpr): TScriptValue;

    function ExecBlock(const Stmts: TStmtArray): TFlowSignal;
    function ExecStmt(S: TStmt): TFlowSignal;
    procedure ExecCommand(S: TStmt);
    procedure RequireArgs(S: TStmt; MinArgs, MaxArgs: Integer);
    procedure EmitPrint(const Msg: string);
  public
    constructor Create(ABuffer: TTextBuffer);
    destructor Destroy; override;
    procedure Execute(const Stmts: TStmtArray);

    property MaxSteps: Int64 read FMaxSteps write FMaxSteps;
    property StepsExecuted: Int64 read FSteps;
    property TraceEnabled: Boolean read FTrace write FTrace;
    property OutputLog: TStringList read FOutput;
    property OnPrint: TPrintCallback read FOnPrint write FOnPrint;
    property OnTrace: TTraceCallback read FOnTrace write FOnTrace;
  end;

implementation

constructor TInterpreter.Create(ABuffer: TTextBuffer);
begin
  inherited Create;
  FBuffer := ABuffer;
  FMaxSteps := 1000000;
  FSteps := 0;
  FTrace := False;
  FOutput := TStringList.Create;
end;

destructor TInterpreter.Destroy;
begin
  FOutput.Free;
  inherited Destroy;
end;

procedure TInterpreter.EmitPrint(const Msg: string);
begin
  FOutput.Add(Msg);
  if Assigned(FOnPrint) then
    FOnPrint(Msg);
end;

function TInterpreter.GetVar(const Name: string; out Val: TScriptValue): Boolean;
var
  I: Integer;
  U: string;
begin
  U := UpperCase(Name);
  if GetBuiltinVar(U, Val) then
  begin
    Result := True;
    Exit;
  end;
  for I := 0 to High(FVars) do
  begin
    if FVars[I].Name = U then
    begin
      Val := FVars[I].Value;
      Result := True;
      Exit;
    end;
  end;
  Result := False;
end;

procedure TInterpreter.SetVar(const Name: string; const Val: TScriptValue);
var
  I: Integer;
  U: string;
begin
  U := UpperCase(Name);
  for I := 0 to High(FVars) do
  begin
    if FVars[I].Name = U then
    begin
      FVars[I].Value := Val;
      Exit;
    end;
  end;
  SetLength(FVars, Length(FVars) + 1);
  FVars[High(FVars)].Name := U;
  FVars[High(FVars)].Value := Val;
end;

function TInterpreter.GetBuiltinVar(const Name: string; out Val: TScriptValue): Boolean;
begin
  Result := True;
  if Name = 'LINE' then Val := MakeInt(FBuffer.CurLine)
  else if Name = 'COL' then Val := MakeInt(FBuffer.CurCol)
  else if (Name = 'LINE_COUNT') or (Name = 'LINES') then Val := MakeInt(FBuffer.LineCount)
  else if Name = 'LINE_LEN' then Val := MakeInt(FBuffer.CurrentLineLength)
  else if Name = 'AT_EOF' then Val := MakeBool(FBuffer.AtEOF)
  else if Name = 'AT_EOL' then Val := MakeBool(FBuffer.AtEOL)
  else if Name = 'AT_SOL' then Val := MakeBool(FBuffer.AtSOL)
  else if Name = 'FOUND' then Val := MakeBool(FBuffer.Found)
  else if Name = 'FOUND_END_COL' then Val := MakeInt(FBuffer.FoundEndCol)
  else if Name = 'REPLACED' then Val := MakeInt(FBuffer.ReplacedCount)
  else if Name = 'CUR_CHAR' then Val := MakeStr(FBuffer.CurrentChar)
  else if Name = 'CUR_LINE' then Val := MakeStr(FBuffer.CurrentLineText)
  else Result := False;
end;

function TInterpreter.EvalExpr(E: TExpr): TScriptValue;
var
  V: TScriptValue;
begin
  case E.Kind of
    ekLiteral:
      Result := E.LitVal;
    ekVar:
      begin
        if not GetVar(E.Name, Result) then
          raise ERuntimeError.CreateFmt('Undefined variable "%s" at line %d, col %d', [E.Name, E.Line, E.Col]);
      end;
    ekUnary:
      begin
        V := EvalExpr(E.Left);
        if E.Op = '-' then
          Result := MakeInt(-ValueToInt(V))
        else if E.Op = 'NOT' then
          Result := MakeBool(not ValueToBool(V))
        else
          raise ERuntimeError.CreateFmt('Unknown unary operator "%s"', [E.Op]);
      end;
    ekBinary:
      Result := EvalBinary(E);
    ekCall:
      Result := EvalCall(E);
  end;
end;

function TInterpreter.EvalBinary(E: TExpr): TScriptValue;
var
  L, R: TScriptValue;
  Denom: Int64;
begin
  // Short-circuit logical operators
  if E.Op = 'AND' then
  begin
    L := EvalExpr(E.Left);
    if not ValueToBool(L) then
      Result := MakeBool(False)
    else
      Result := MakeBool(ValueToBool(EvalExpr(E.Right)));
    Exit;
  end;
  if E.Op = 'OR' then
  begin
    L := EvalExpr(E.Left);
    if ValueToBool(L) then
      Result := MakeBool(True)
    else
      Result := MakeBool(ValueToBool(EvalExpr(E.Right)));
    Exit;
  end;

  L := EvalExpr(E.Left);
  R := EvalExpr(E.Right);

  if E.Op = '+' then
  begin
    if (L.Kind = vkStr) or (R.Kind = vkStr) then
      Result := MakeStr(ValueToString(L) + ValueToString(R))
    else
      Result := MakeInt(ValueToInt(L) + ValueToInt(R));
  end
  else if E.Op = '-' then
    Result := MakeInt(ValueToInt(L) - ValueToInt(R))
  else if E.Op = '*' then
    Result := MakeInt(ValueToInt(L) * ValueToInt(R))
  else if E.Op = '/' then
  begin
    Denom := ValueToInt(R);
    if Denom = 0 then
      raise ERuntimeError.CreateFmt('Division by zero at line %d, col %d', [E.Line, E.Col]);
    Result := MakeInt(ValueToInt(L) div Denom);
  end
  else if E.Op = 'MOD' then
  begin
    Denom := ValueToInt(R);
    if Denom = 0 then
      raise ERuntimeError.CreateFmt('Modulo by zero at line %d, col %d', [E.Line, E.Col]);
    Result := MakeInt(ValueToInt(L) mod Denom);
  end
  else if E.Op = '=' then
  begin
    if (L.Kind = vkStr) or (R.Kind = vkStr) then
      Result := MakeBool(ValueToString(L) = ValueToString(R))
    else if (L.Kind = vkBool) and (R.Kind = vkBool) then
      Result := MakeBool(L.BoolVal = R.BoolVal)
    else
      Result := MakeBool(ValueToInt(L) = ValueToInt(R));
  end
  else if E.Op = '!=' then
  begin
    if (L.Kind = vkStr) or (R.Kind = vkStr) then
      Result := MakeBool(ValueToString(L) <> ValueToString(R))
    else if (L.Kind = vkBool) and (R.Kind = vkBool) then
      Result := MakeBool(L.BoolVal <> R.BoolVal)
    else
      Result := MakeBool(ValueToInt(L) <> ValueToInt(R));
  end
  else if E.Op = '<' then
  begin
    if (L.Kind = vkStr) and (R.Kind = vkStr) then
      Result := MakeBool(L.StrVal < R.StrVal)
    else
      Result := MakeBool(ValueToInt(L) < ValueToInt(R));
  end
  else if E.Op = '<=' then
  begin
    if (L.Kind = vkStr) and (R.Kind = vkStr) then
      Result := MakeBool(L.StrVal <= R.StrVal)
    else
      Result := MakeBool(ValueToInt(L) <= ValueToInt(R));
  end
  else if E.Op = '>' then
  begin
    if (L.Kind = vkStr) and (R.Kind = vkStr) then
      Result := MakeBool(L.StrVal > R.StrVal)
    else
      Result := MakeBool(ValueToInt(L) > ValueToInt(R));
  end
  else if E.Op = '>=' then
  begin
    if (L.Kind = vkStr) and (R.Kind = vkStr) then
      Result := MakeBool(L.StrVal >= R.StrVal)
    else
      Result := MakeBool(ValueToInt(L) >= ValueToInt(R));
  end
  else
    raise ERuntimeError.CreateFmt('Unknown operator "%s"', [E.Op]);
end;

function TInterpreter.EvalCall(E: TExpr): TScriptValue;
var
  Fn, S, Sub: string;
  StartIdx, SubLen, Code: Int64;

  procedure CheckArity(ExpectedMin, ExpectedMax: Integer);
  begin
    if (Length(E.Args) < ExpectedMin) or (Length(E.Args) > ExpectedMax) then
      raise ERuntimeError.CreateFmt('Function %s expects %d..%d argument(s) at line %d, col %d',
        [Fn, ExpectedMin, ExpectedMax, E.Line, E.Col]);
  end;

begin
  Fn := E.Name;
  if Fn = 'LEN' then
  begin
    CheckArity(1, 1);
    Result := MakeInt(Length(ValueToString(EvalExpr(E.Args[0]))));
  end
  else if Fn = 'UPPER' then
  begin
    CheckArity(1, 1);
    Result := MakeStr(UpperCase(ValueToString(EvalExpr(E.Args[0]))));
  end
  else if Fn = 'LOWER' then
  begin
    CheckArity(1, 1);
    Result := MakeStr(LowerCase(ValueToString(EvalExpr(E.Args[0]))));
  end
  else if Fn = 'TRIM' then
  begin
    CheckArity(1, 1);
    Result := MakeStr(Trim(ValueToString(EvalExpr(E.Args[0]))));
  end
  else if Fn = 'SUBSTR' then
  begin
    CheckArity(2, 3);
    S := ValueToString(EvalExpr(E.Args[0]));
    StartIdx := ValueToInt(EvalExpr(E.Args[1]));
    if Length(E.Args) = 3 then
      SubLen := ValueToInt(EvalExpr(E.Args[2]))
    else
      SubLen := Length(S);
    if StartIdx < 1 then StartIdx := 1;
    if SubLen < 0 then SubLen := 0;
    Result := MakeStr(Copy(S, StartIdx, SubLen));
  end
  else if Fn = 'CONTAINS' then
  begin
    CheckArity(2, 2);
    S := ValueToString(EvalExpr(E.Args[0]));
    Sub := ValueToString(EvalExpr(E.Args[1]));
    Result := MakeBool(Pos(Sub, S) > 0);
  end
  else if Fn = 'STARTS_WITH' then
  begin
    CheckArity(2, 2);
    S := ValueToString(EvalExpr(E.Args[0]));
    Sub := ValueToString(EvalExpr(E.Args[1]));
    Result := MakeBool(Copy(S, 1, Length(Sub)) = Sub);
  end
  else if Fn = 'ENDS_WITH' then
  begin
    CheckArity(2, 2);
    S := ValueToString(EvalExpr(E.Args[0]));
    Sub := ValueToString(EvalExpr(E.Args[1]));
    if Length(Sub) > Length(S) then
      Result := MakeBool(False)
    else
      Result := MakeBool(Copy(S, Length(S) - Length(Sub) + 1, Length(Sub)) = Sub);
  end
  else if Fn = 'POS' then
  begin
    CheckArity(2, 2);
    Sub := ValueToString(EvalExpr(E.Args[0]));
    S := ValueToString(EvalExpr(E.Args[1]));
    Result := MakeInt(Pos(Sub, S));
  end
  else if Fn = 'STR' then
  begin
    CheckArity(1, 1);
    Result := MakeStr(ValueToString(EvalExpr(E.Args[0])));
  end
  else if Fn = 'INT' then
  begin
    CheckArity(1, 1);
    Result := MakeInt(ValueToInt(EvalExpr(E.Args[0])));
  end
  else if Fn = 'CHR' then
  begin
    CheckArity(1, 1);
    Code := ValueToInt(EvalExpr(E.Args[0]));
    if (Code < 0) or (Code > 255) then
      raise ERuntimeError.CreateFmt('CHR code %d out of range [0..255] at line %d, col %d', [Code, E.Line, E.Col]);
    Result := MakeStr(Chr(Byte(Code)));
  end
  else if Fn = 'ORD' then
  begin
    CheckArity(1, 1);
    S := ValueToString(EvalExpr(E.Args[0]));
    if S = '' then
      Result := MakeInt(0)
    else
      Result := MakeInt(Ord(S[1]));
  end
  else if Fn = 'GET_LINE' then
  begin
    CheckArity(1, 1);
    Result := MakeStr(FBuffer.Lines[ValueToInt(EvalExpr(E.Args[0]))]);
  end
  else
    raise ERuntimeError.CreateFmt('Unknown function "%s" at line %d, col %d', [Fn, E.Line, E.Col]);
end;

procedure TInterpreter.Execute(const Stmts: TStmtArray);
begin
  FSteps := 0;
  FOutput.Clear;
  ExecBlock(Stmts);
end;

function TInterpreter.ExecBlock(const Stmts: TStmtArray): TFlowSignal;
var
  I: Integer;
begin
  Result := fsNone;
  for I := 0 to High(Stmts) do
  begin
    Result := ExecStmt(Stmts[I]);
    if Result <> fsNone then
      Exit;
  end;
end;

function TInterpreter.ExecStmt(S: TStmt): TFlowSignal;
var
  I: Integer;
  StartV, EndV, StepV, CurV, RepeatCount: Int64;
  Sig: TFlowSignal;
  LineIdx, CountBefore, Delta: Integer;
begin
  Result := fsNone;
  Inc(FSteps);
  if FSteps > FMaxSteps then
    raise ERuntimeError.CreateFmt('Execution step limit (%d) exceeded — possible infinite loop at line %d',
      [FMaxSteps, S.Line]);

  if FTrace then
  begin
    if Assigned(FOnTrace) then
      FOnTrace(S.Line, S.Col, S.Name, FBuffer.CurLine, FBuffer.CurCol)
    else
      WriteLn(StdErr, Format('[trace] script:%d buf(%d:%d) %s', [S.Line, FBuffer.CurLine, FBuffer.CurCol, S.Name]));
  end;

  case S.Kind of
    skBreak:
      Result := fsBreak;
    skContinue:
      Result := fsContinue;
    skAssign:
      SetVar(S.Name, EvalExpr(S.Args[0]));
    skPrint:
      EmitPrint(ValueToString(EvalExpr(S.Args[0])));
    skCommand:
      ExecCommand(S);
    skIf:
      begin
        for I := 0 to High(S.Branches) do
        begin
          if ValueToBool(EvalExpr(S.Branches[I].Condition)) then
          begin
            Result := ExecBlock(S.Branches[I].Body);
            Exit;
          end;
        end;
        if Length(S.ElseBody) > 0 then
          Result := ExecBlock(S.ElseBody);
      end;
    skWhile:
      begin
        while ValueToBool(EvalExpr(S.Cond)) do
        begin
          Sig := ExecBlock(S.Body);
          if Sig = fsBreak then
            Break;
          Inc(FSteps);
          if FSteps > FMaxSteps then
            raise ERuntimeError.CreateFmt('Execution step limit (%d) exceeded in WHILE loop at line %d',
              [FMaxSteps, S.Line]);
        end;
      end;
    skFor:
      begin
        StartV := ValueToInt(EvalExpr(S.StartExpr));
        EndV := ValueToInt(EvalExpr(S.EndExpr));
        if Assigned(S.StepExpr) then
          StepV := ValueToInt(EvalExpr(S.StepExpr))
        else if StartV <= EndV then
          StepV := 1
        else
          StepV := -1;

        if StepV = 0 then
          raise ERuntimeError.CreateFmt('FOR loop STEP cannot be 0 at line %d', [S.Line]);

        CurV := StartV;
        while ((StepV > 0) and (CurV <= EndV)) or ((StepV < 0) and (CurV >= EndV)) do
        begin
          SetVar(S.Name, MakeInt(CurV));
          Sig := ExecBlock(S.Body);
          if Sig = fsBreak then
            Break;
          CurV := CurV + StepV;
          Inc(FSteps);
          if FSteps > FMaxSteps then
            raise ERuntimeError.CreateFmt('Execution step limit (%d) exceeded in FOR loop at line %d',
              [FMaxSteps, S.Line]);
        end;
      end;
    skRepeat:
      begin
        RepeatCount := ValueToInt(EvalExpr(S.StartExpr));
        CurV := 1;
        while CurV <= RepeatCount do
        begin
          Sig := ExecBlock(S.Body);
          if Sig = fsBreak then
            Break;
          Inc(CurV);
          Inc(FSteps);
          if FSteps > FMaxSteps then
            raise ERuntimeError.CreateFmt('Execution step limit (%d) exceeded in REPEAT loop at line %d',
              [FMaxSteps, S.Line]);
        end;
      end;
    skForEachLine:
      begin
        LineIdx := 1;
        while LineIdx <= FBuffer.LineCount do
        begin
          FBuffer.GotoPos(LineIdx, 1);
          CountBefore := FBuffer.LineCount;
          Sig := ExecBlock(S.Body);
          if Sig = fsBreak then
            Break;
          Delta := FBuffer.LineCount - CountBefore;
          LineIdx := LineIdx + 1 + Delta;
          if LineIdx < 1 then
            LineIdx := 1;
          Inc(FSteps);
          if FSteps > FMaxSteps then
            raise ERuntimeError.CreateFmt('Execution step limit (%d) exceeded in FOREACH_LINE loop at line %d',
              [FMaxSteps, S.Line]);
        end;
      end;
  end;
end;

procedure TInterpreter.RequireArgs(S: TStmt; MinArgs, MaxArgs: Integer);
begin
  if (Length(S.Args) < MinArgs) or (Length(S.Args) > MaxArgs) then
    raise ERuntimeError.CreateFmt('Command %s expects %d..%d argument(s), got %d at line %d',
      [S.Name, MinArgs, MaxArgs, Length(S.Args), S.Line]);
end;

procedure TInterpreter.ExecCommand(S: TStmt);
var
  Cmd: string;
  Count: Integer;
  Val: TScriptValue;
  StrArg: string;
begin
  Cmd := S.Name;

  // Whole-text movement
  if Cmd = 'TOP' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.MoveTop;
  end
  else if Cmd = 'BOTTOM' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.MoveBottom;
  end
  else if (Cmd = 'GOTO_LINE') or (Cmd = 'GOTOLINE') then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.GotoLine(ValueToInt(EvalExpr(S.Args[0])));
  end
  else if (Cmd = 'GOTO_COL') or (Cmd = 'GOTOCOL') then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.GotoCol(ValueToInt(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'GOTO' then
  begin
    RequireArgs(S, 2, 2);
    FBuffer.GotoPos(ValueToInt(EvalExpr(S.Args[0])), ValueToInt(EvalExpr(S.Args[1])));
  end
  else if (Cmd = 'MOVE_UP') or (Cmd = 'UP') then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.MoveUp(Count);
  end
  else if (Cmd = 'MOVE_DOWN') or (Cmd = 'DOWN') then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.MoveDown(Count);
  end
  else if Cmd = 'NEXT_LINE' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.NextLine;
  end
  else if Cmd = 'PREV_LINE' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.PrevLine;
  end

  // Current-row movement
  else if (Cmd = 'LINE_START') or (Cmd = 'HOME') then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.LineStart;
  end
  else if (Cmd = 'LINE_END') or (Cmd = 'END') then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.LineEnd;
  end
  else if (Cmd = 'MOVE_LEFT') or (Cmd = 'LEFT') then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.MoveLeft(Count);
  end
  else if (Cmd = 'MOVE_RIGHT') or (Cmd = 'RIGHT') then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.MoveRight(Count);
  end
  else if Cmd = 'NEXT_WORD' then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.NextWord(Count);
  end
  else if Cmd = 'PREV_WORD' then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.PrevWord(Count);
  end
  else if Cmd = 'SKIP_WS' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.SkipWhitespace;
  end

  // Insertion & deletion
  else if Cmd = 'INSERT' then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.InsertText(ValueToString(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'INSERT_CHAR' then
  begin
    RequireArgs(S, 1, 1);
    Val := EvalExpr(S.Args[0]);
    if Val.Kind = vkInt then
      FBuffer.InsertChar(Chr(Byte(Val.IntVal and $FF)))
    else
    begin
      StrArg := ValueToString(Val);
      if StrArg <> '' then
        FBuffer.InsertChar(StrArg[1]);
    end;
  end
  else if Cmd = 'NEWLINE' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.InsertNewline;
  end
  else if Cmd = 'INSERT_LINE' then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.InsertLineBelow(ValueToString(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'PREPEND_LINE' then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.PrependLineAbove(ValueToString(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'APPEND_LINE' then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.AppendLineToEnd(ValueToString(EvalExpr(S.Args[0])));
  end
  else if (Cmd = 'DELETE_CHAR') or (Cmd = 'DEL_CHAR') or (Cmd = 'DELETE') then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.DeleteCharsForward(Count);
  end
  else if Cmd = 'BACKSPACE' then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.BackspaceChars(Count);
  end
  else if Cmd = 'DELETE_LINE' then
  begin
    RequireArgs(S, 0, 1);
    if Length(S.Args) = 1 then Count := ValueToInt(EvalExpr(S.Args[0])) else Count := 1;
    FBuffer.DeleteLines(Count);
  end
  else if Cmd = 'CLEAR_LINE' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.ClearLine;
  end
  else if Cmd = 'TRIM_LINE' then
  begin
    RequireArgs(S, 0, 0);
    FBuffer.TrimCurrentLine;
  end

  // Find & Replace
  else if (Cmd = 'FIND') or (Cmd = 'FIND_NEXT') then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.FindForward(ValueToString(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'FIND_PREV' then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.FindBackward(ValueToString(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'FIND_IN_LINE' then
  begin
    RequireArgs(S, 1, 1);
    FBuffer.FindInLine(ValueToString(EvalExpr(S.Args[0])));
  end
  else if Cmd = 'REPLACE' then
  begin
    RequireArgs(S, 2, 2);
    FBuffer.ReplaceNext(
      ValueToString(EvalExpr(S.Args[0])),
      ValueToString(EvalExpr(S.Args[1]))
    );
  end
  else if Cmd = 'REPLACE_ALL' then
  begin
    RequireArgs(S, 2, 2);
    FBuffer.ReplaceAll(
      ValueToString(EvalExpr(S.Args[0])),
      ValueToString(EvalExpr(S.Args[1]))
    );
  end
  else if Cmd = 'REPLACE_LINE' then
  begin
    RequireArgs(S, 2, 2);
    FBuffer.ReplaceInLine(
      ValueToString(EvalExpr(S.Args[0])),
      ValueToString(EvalExpr(S.Args[1]))
    );
  end
  else
    raise ERuntimeError.CreateFmt('Unknown command "%s" at line %d, col %d', [Cmd, S.Line, S.Col]);
end;

end.
