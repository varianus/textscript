FPC = fpc
FPCFLAGS = -O2 -Mobjfpc -Sh -vewnhi
TARGET = textscript
SOURCES = textscript.pas uBuffer.pas uAST.pas uLexer.pas uParser.pas uInterpreter.pas

.PHONY: all clean test

all: $(TARGET)

$(TARGET): $(SOURCES)
	$(FPC) $(FPCFLAGS) textscript.pas

test: $(TARGET)
	./$(TARGET) examples/normalize_log.tsl examples/sample_log.txt
	./$(TARGET) examples/add_line_numbers.tsl examples/sample_code.txt
	./$(TARGET) examples/csv_to_markdown.tsl examples/sample_data.csv

clean:
	rm -f $(TARGET) *.o *.ppu
