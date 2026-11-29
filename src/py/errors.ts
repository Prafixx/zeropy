// Plain-language explanations of Python errors. The real traceback is always
// shown next to these: the goal is to teach how to read it, not to hide it.
import type { PyError } from '@/engine/types';

interface Explanation {
  what: string;
  tryThis: string;
}

const BY_TYPE: Record<string, Explanation> = {
  NameError: {
    what: 'Python does not know this name.',
    tryThis: 'Check the spelling. Check that the variable is created on an earlier line.',
  },
  SyntaxError: {
    what: 'Python cannot read this line. The grammar of the code is wrong.',
    tryThis: 'Look at the marked line. Check quotes, brackets and missing symbols.',
  },
  IndentationError: {
    what: 'The spaces at the start of a line are wrong.',
    tryThis: 'Lines at the same level must start in the same column.',
  },
  TypeError: {
    what: 'An operation got a value of the wrong type.',
    tryThis: 'Check the types. For example, text and a number cannot be added.',
  },
  ValueError: {
    what: 'The type is right, but the value is not accepted.',
    tryThis: 'Check the value that goes into the function on this line.',
  },
  MemoryError: {
    what: 'The program needs more memory than there is.',
    tryThis: 'Make a smaller list or text. Look for a loop that adds to a list and never ends.',
  },
  ZeroDivisionError: {
    what: 'The code divides by zero.',
    tryThis: 'Check the value on the right side of the division.',
  },
  IndexError: {
    what: 'The position does not exist in this sequence.',
    tryThis: 'Positions start at 0. The last one is the length minus 1.',
  },
  KeyError: {
    what: 'This key does not exist in the dictionary.',
    tryThis: 'Check the spelling of the key and the keys that exist.',
  },
  AttributeError: {
    what: 'This value does not have that attribute or method.',
    tryThis: 'Check the type of the value and the spelling after the dot.',
  },
  JSONDecodeError: {
    what: 'This text is not correct JSON, so json cannot read it.',
    tryThis: 'JSON needs double quotes, and true, false and null in small letters. The message names the line and the column. Make JSON text with json.dumps, not with str().',
  },
  FileNotFoundError: {
    what: 'There is no file with this name in this place.',
    tryThis: 'Check the name and the folder in the message. path.exists() tells you if the file is there.',
  },
  IsADirectoryError: {
    what: 'This path is a folder, not a file.',
    tryThis: 'Add the name of a file to the path, for example folder / "notes.txt".',
  },
  ModuleNotFoundError: {
    what: 'Python cannot find a module with this name.',
    tryThis: 'Check the spelling, for example math, random, datetime. A module that is not part of Python must be installed first.',
  },
  AssertionError: {
    what: 'A test with assert found a wrong result.',
    tryThis: 'The marked line is the test. Call the function it tests with the same values and look at the result.',
  },
  EOFError: {
    what: 'The program asked for input, but there was none.',
    tryThis: 'Call input() only as many times as the task needs.',
  },
  Timeout: {
    what: 'The program did not stop.',
    tryThis: 'Look for a loop that never ends.',
  },
  RecursionError: {
    what: 'A function called itself too many times, one call inside the other, and never stopped.',
    tryThis: 'Give the function a case where it returns without calling itself, and make every call come closer to that case.',
  },
  TclError: {
    what: 'tkinter does not know this option or value.',
    tryThis: 'Check the name of the option in the message: for example text, fg, bg, font, width, command.',
  },
  OverflowError: {
    what: 'The result is a number that is too big for a float.',
    tryThis: 'Check the numbers on this line. A whole number (int) can be as big as you want, a float cannot.',
  },
  RuntimeError: {
    what: 'Something went wrong while the program ran, and no other kind of error fits.',
    tryThis: 'Read the message: it says what happened.',
  },
  NotImplementedError: {
    what: 'This method has no code yet: it only says that a child class must write its own.',
    tryThis: 'Write the method in the child class, with the same name.',
  },
  StopIteration: {
    what: 'next() asked for one more value, but there are no more values.',
    tryThis: 'Give next() a second value to get back at the end: next(values, None). Or use a for loop.',
  },
  StopAsyncIteration: {
    what: 'There are no more values to wait for.',
    tryThis: 'Use an async for loop: it ends by itself.',
  },
  ImportError: {
    what: 'The module was found, but the import did not work.',
    tryThis: 'Read the message: often the name after import is wrong, or two files import each other.',
  },
  TabError: {
    what: 'The spaces at the start of the lines mix tabs and spaces.',
    tryThis: 'Use four spaces for each level, and no tabs.',
  },
  PermissionError: {
    what: 'The program is not allowed to open or change this file.',
    tryThis: 'Check the path in the message. Choose a file or a folder of your own.',
  },
  FileExistsError: {
    what: 'There is already a file or a folder with this name.',
    tryThis: 'Choose another name, or check first with path.exists(). For a folder: mkdir(exist_ok=True).',
  },
  NotADirectoryError: {
    what: 'A part of this path is a file, not a folder.',
    tryThis: 'Check the path in the message: a folder is needed there.',
  },
  OSError: {
    what: 'The computer could not do this with a file, a folder or a connection.',
    tryThis: 'Read the message: it names the problem and the path.',
  },
  UnicodeDecodeError: {
    what: 'These bytes are not text in the encoding that the program used.',
    tryThis: 'Open the file with the right encoding, for example encoding="utf-8". A picture or a program file is not text: open it with "rb".',
  },
  UnicodeEncodeError: {
    what: 'This text has a character that the encoding cannot hold.',
    tryThis: 'Use encoding="utf-8": it can hold every character.',
  },
  UnicodeError: {
    what: 'Text and bytes do not fit together.',
    tryThis: 'Use encoding="utf-8" when you open a file, and for encode() and decode().',
  },
  LookupError: {
    what: 'The thing that the program looked for does not exist.',
    tryThis: 'Check the key, the position or the name on this line.',
  },
  ArithmeticError: {
    what: 'A calculation is not possible with these numbers.',
    tryThis: 'Check the values on this line.',
  },
  TimeoutError: {
    what: 'It took too long, so the program stopped waiting.',
    tryThis: 'Give it more time, or catch TimeoutError and tell the user.',
  },
  ExceptionGroup: {
    what: 'Several errors happened together. The message lists each one.',
    tryThis: 'Read the errors one by one. To catch them, use except* with a star.',
  },
  KeyboardInterrupt: {
    what: 'The program was stopped with Ctrl + C.',
    tryThis: 'This is the normal way to stop a program. Run it again.',
  },
  Exception: {
    what: 'The program raised an error of the general kind.',
    tryThis: 'Read the message. In your own code, raise a kind that says more, for example ValueError.',
  },
  InvalidOperation: {
    what: 'Decimal cannot make a number from this value, or cannot do this calculation.',
    tryThis: 'Check the text that goes into Decimal(): only digits, one point and a sign.',
  },
  StatisticsError: {
    what: 'The statistics module needs more data for this.',
    tryThis: 'Check that the list is not empty. stdev() needs two values or more.',
  },
  PatternError: {
    what: 'This regular expression is not correct.',
    tryThis: 'Check brackets and backslashes. The message names the place. Write the pattern as r"...".',
  },
  FrozenInstanceError: {
    what: 'This dataclass is frozen: its values cannot change.',
    tryThis: 'Make a new object with the new value, for example with replace(obj, name=value).',
  },
  Empty: {
    what: 'The queue has no more values.',
    tryThis: 'Check with empty() first, or catch queue.Empty.',
  },
  Full: {
    what: 'The queue has no more room.',
    tryThis: 'Take a value out first, or give the queue a bigger maxsize.',
  },
  CancelledError: {
    what: 'This task was cancelled before it ended.',
    tryThis: 'If you cancel a task, catch asyncio.CancelledError where you wait for it.',
  },
  OperationalError: {
    what: 'SQLite could not run this command.',
    tryThis: 'Read the message: often a table or a column has another name, or the SQL has a mistake.',
  },
  IntegrityError: {
    what: 'This row breaks a rule of the table: for example, the value must be there, or must be unique.',
    tryThis: 'Check the values of the row against CREATE TABLE.',
  },
  ProgrammingError: {
    what: 'The program uses SQLite in a wrong way.',
    tryThis: 'Check that each ? has one value, as a tuple: (name,). Check that the connection is still open.',
  },
  InterfaceError: {
    what: 'SQLite cannot use this value.',
    tryThis: 'Give texts, numbers, bytes or None.',
  },
  AxisError: {
    what: 'The array does not have this axis.',
    tryThis: 'Look at array.ndim: the axes go from 0 to ndim - 1.',
  },
  LinAlgError: {
    what: 'This calculation is not possible with these numbers.',
    tryThis: 'Check the shapes and the values: for example, two rows may say the same thing.',
  },
  TemplateNotFound: {
    what: 'Flask cannot find this template.',
    tryThis: 'Check the name, and that the file is in the folder templates.',
  },
  BuildError: {
    what: 'Flask cannot make this address: url_for() got a name that no route has.',
    tryThis: 'Give url_for() the name of the function, not the address. Add the values that the route needs.',
  },
  GPIOPinInUse: {
    what: 'Two parts use the same GPIO pin.',
    tryThis: 'Give each part its own pin, and make each part only once.',
  },
  GPIOZeroError: {
    what: 'gpiozero cannot work with this part or pin.',
    tryThis: 'Check the pin number and the values in the message.',
  },
  CalledProcessError: {
    what: 'The other program ended with an error code.',
    tryThis: 'Look at its output. check=True raises this error.',
  },
  // requests (the real one on a computer, and the pretend web in the page)
  ConnectionError: {
    what: 'The request reached no server: no internet, or a wrong address.',
    tryThis: 'Check the address in the message. In a program, catch requests.ConnectionError and tell the user that the server cannot be reached.',
  },
  ReadTimeout: {
    what: 'The server did not answer in time.',
    tryThis: 'Catch requests.Timeout and tell the user to try again later. Always give requests.get a timeout.',
  },
  HTTPError: {
    what: 'The server answered with an error code, for example 404 (not found) or 500 (server error).',
    tryThis: 'raise_for_status() raised it. Check the address and the parameters, or catch requests.HTTPError and show a clear message.',
  },
};

/** Errors whose meaning depends on the message, not only on the type. */
const BY_MESSAGE: { type: string; pattern: RegExp; explain: Explanation }[] = [
  {
    // A method without self: Python passes the object, the def takes nothing.
    type: 'TypeError',
    pattern: /takes 0 positional arguments but 1 was given/,
    explain: {
      what: 'A method was called on an object, but its def line has no self. Python always passes the object as the first value.',
      tryThis: 'Write self first in the def line of the method, for example def click(self):',
    },
  },
  {
    // A dataclass field with a list (or dict, set) as its default.
    type: 'ValueError',
    pattern: /mutable default .* use default_factory/,
    explain: {
      what: 'A dataclass cannot use a list, dictionary or set as a default: all objects would share it.',
      tryThis: 'Write field(default_factory=list), and import field: from dataclasses import dataclass, field',
    },
  },
  {
    // __str__ printed the text instead of returning it.
    type: 'TypeError',
    pattern: /__str__ returned non-string/,
    explain: {
      what: '__str__ must give back a text, but it gave back something else, often None.',
      tryThis: 'In __str__, write return f"..." instead of print(...). A function without return gives back None.',
    },
  },
  {
    // A class without __init__ (often a typo like __int__ or _init_).
    type: 'TypeError',
    pattern: /\(\) takes no arguments/,
    explain: {
      what: 'The class has no __init__, so it cannot take values when you make an object.',
      tryThis: 'Check the name of __init__: two underscores, init, two underscores.',
    },
  },
  {
    // missing 1 required positional argument / takes 1 positional argument
    // but 2 were given / got an unexpected keyword argument /
    // sorted expected 1 argument, got 2 / len() takes exactly one argument
    type: 'TypeError',
    pattern: /positional argument|keyword argument|expected (at most )?\d+ arguments?, got|takes (exactly )?(no|one|\d+) arguments?/,
    explain: {
      what: 'The call does not match the function. The number or the names of the values are wrong.',
      tryThis: 'Compare the call with the def line: one value for each parameter, and the same names.',
    },
  },
  {
    // Often a name of a built-in function was used for a value: sum = 0, list = [...].
    type: 'TypeError',
    pattern: /object is not callable/,
    explain: {
      what: 'The code calls a value with ( ), but the value is not a function. Often a variable has the name of a function, like sum = 0 or list = [...]: then the name points at the value, not at the function.',
      tryThis: 'Look at the name before the ( . If your code gives that name a value, choose another name, like total instead of sum. Also check for a missing * : 3(x + 1) must be 3 * (x + 1).',
    },
  },
  {
    type: 'TypeError',
    pattern: /is not JSON serializable/,
    explain: {
      what: 'JSON cannot hold a value of this type.',
      tryThis: 'JSON knows dictionaries, lists, texts, numbers, True, False and None. Turn other values into one of these first, for example a set into a list.',
    },
  },
  {
    type: 'JSONDecodeError',
    pattern: /requests\.exceptions\.JSONDecodeError/,
    explain: {
      what: 'The answer of the server is not JSON, so .json() cannot read it.',
      tryThis: 'Check status_code first: an error page is often HTML. print(response.text) shows what came back.',
    },
  },
  {
    type: 'NameError',
    pattern: /forget to import/,
    explain: {
      what: 'This name is a module, but the program never imported it.',
      tryThis: 'Add the import at the top of the program, for example import math.',
    },
  },
  {
    type: 'Timeout',
    pattern: /Python itself stopped/,
    explain: {
      what: 'This program stopped Python itself, so Python started again.',
      tryThis: 'Look for a list inside a list inside a list without end, very many calls inside calls, or os._exit. Then press Run again.',
    },
  },
  {
    type: 'Timeout',
    pattern: /package could not be loaded/,
    explain: {
      what: 'A package that this program needs could not be loaded.',
      tryThis: 'Check your internet connection, then press Run again.',
    },
  },
  {
    type: 'Timeout',
    pattern: /printed too much text/,
    explain: {
      what: 'The program printed too much text, so it was stopped. The output shows the first part.',
      tryThis: 'Print less: a loop that prints many lines, or one very long text. If a loop never ends, look at its condition.',
    },
  },
  {
    type: 'AttributeError',
    pattern: /'NoneType' object has no attribute/,
    explain: {
      what: 'This value is None: it is empty, so it has no methods.',
      tryThis: 'Look where the value comes from. Often a function has no return, or a method like list.sort() gives back None.',
    },
  },
  {
    type: 'TypeError',
    pattern: /'NoneType' object is not (subscriptable|iterable)/,
    explain: {
      what: 'This value is None, so you cannot take a part of it or loop over it.',
      tryThis: 'Look where the value comes from. Often a function has no return, or a method like list.sort() gives back None.',
    },
  },
  {
    type: 'TypeError',
    pattern: /can only concatenate str/,
    explain: {
      what: 'A text and another type cannot be added with +.',
      tryThis: 'Use an f-string: f"Age: {age}". Or make a text with str(age).',
    },
  },
  {
    type: 'TypeError',
    pattern: /can only concatenate list/,
    explain: {
      what: 'Only a list can be added to a list with +.',
      tryThis: 'To add one value, use append(value), or put it in square brackets: [value].',
    },
  },
  {
    type: 'TypeError',
    pattern: /unsupported operand type/,
    explain: {
      what: 'These two types do not work together with this sign.',
      tryThis: 'The message names both types. input() gives text: make a number with int() or float().',
    },
  },
  {
    type: 'TypeError',
    pattern: /not supported between instances/,
    explain: {
      what: 'These two types cannot be compared.',
      tryThis: 'Compare a number with a number and a text with a text. input() gives text: use int() or float().',
    },
  },
  {
    type: 'TypeError',
    pattern: /object is not iterable/,
    explain: {
      what: 'A loop or this function needs several values, but got one single value.',
      tryThis: 'For numbers, use range(n). Check that the name holds a list, a text or another collection.',
    },
  },
  {
    type: 'TypeError',
    pattern: /is not subscriptable/,
    explain: {
      what: 'Square brackets [ ] do not work with this value.',
      tryThis: 'Only texts, lists, tuples and dictionaries have parts. To call a function, use round brackets ( ).',
    },
  },
  {
    type: 'TypeError',
    pattern: /unhashable type/,
    explain: {
      what: 'A list, dictionary or set cannot be a key or a value of a set.',
      tryThis: 'Use a tuple in its place: (1, 2).',
    },
  },
  {
    type: 'TypeError',
    pattern: /does not support item assignment/,
    explain: {
      what: 'A part of this value cannot be changed: texts and tuples never change.',
      tryThis: 'Make a new value. For a text: text.replace(old, new). Or use a list.',
    },
  },
  {
    type: 'TypeError',
    pattern: /cannot be interpreted as an integer/,
    explain: {
      what: 'A whole number is needed here.',
      tryThis: 'Make one with int(...). A division with / gives a float: use // for a whole number.',
    },
  },
  {
    type: 'TypeError',
    pattern: /indices must be integers|slice indices/,
    explain: {
      what: 'A position must be a whole number.',
      tryThis: 'Check the value in the square brackets. For a name as the key, you need a dictionary.',
    },
  },
  {
    type: 'ValueError',
    pattern: /invalid literal for int\(\)/,
    explain: {
      what: 'int() cannot read this text as a whole number.',
      tryThis: 'The message shows the text. Check it, or use float() for a number with a point.',
    },
  },
  {
    type: 'ValueError',
    pattern: /could not convert string to float/,
    explain: {
      what: 'float() cannot read this text as a number.',
      tryThis: 'The message shows the text. Use a point, not a comma: 2.5.',
    },
  },
  {
    type: 'ValueError',
    pattern: /(not enough|too many) values to unpack/,
    explain: {
      what: 'The number of names on the left is not the number of values on the right.',
      tryThis: 'Count both. The message says how many values there are.',
    },
  },
  {
    type: 'ValueError',
    pattern: /is not in (list|tuple)|substring not found|x not in list/,
    explain: {
      what: 'The value is not there, so it has no position and cannot be taken out.',
      tryThis: 'Check first with in: if value in values.',
    },
  },
  {
    type: 'ValueError',
    pattern: /math domain error|expected a (nonnegative|positive) input/,
    explain: {
      what: 'The math function cannot take this number, for example the square root of a negative number.',
      tryThis: 'Check the value before you call the function.',
    },
  },
  {
    type: 'ValueError',
    pattern: /Exceeds the limit/,
    explain: {
      what: 'This whole number has too many digits to be shown as text.',
      tryThis: 'Print a smaller number, or only a part of it.',
    },
  },
  {
    type: 'ValueError',
    pattern: /is empty|arg is an empty sequence|iterable argument is empty/,
    explain: {
      what: 'max() or min() got no values.',
      tryThis: 'Check that the list is not empty, or give a default: max(values, default=0).',
    },
  },
  {
    type: 'IndexError',
    pattern: /pop from (an )?empty/,
    explain: {
      what: 'There is nothing to take out: the list is empty.',
      tryThis: 'Check first: if values. Or use while values.',
    },
  },
  {
    type: 'IndexError',
    pattern: /assignment index out of range/,
    explain: {
      what: 'This position does not exist yet, so nothing can be put there.',
      tryThis: 'Add a new value with append(value).',
    },
  },
  {
    type: 'AttributeError',
    pattern: /module .* has no attribute/,
    explain: {
      what: 'The module does not have this name.',
      tryThis: 'Check the spelling. Check also that none of your own files has the name of the module.',
    },
  },
  {
    type: 'ImportError',
    pattern: /cannot import name/,
    explain: {
      what: 'The module does not have this name.',
      tryThis: 'Check the spelling, and that the name is in that file. Two files must not import each other.',
    },
  },
  {
    type: 'RuntimeError',
    pattern: /changed size during iteration/,
    explain: {
      what: 'The loop changes the dictionary or set that it walks over.',
      tryThis: 'Loop over a copy: for key in list(data).',
    },
  },
  {
    type: 'RuntimeError',
    pattern: /cannot reuse already awaited|was never awaited/,
    explain: {
      what: 'A coroutine can be awaited once only.',
      tryThis: 'Call the async function again to get a new coroutine.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /was never closed/,
    explain: {
      what: 'A bracket is open and never closed.',
      tryThis: 'Find the bracket that the message names, and close it.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /unterminated/,
    explain: {
      what: 'A text starts with a quote and has no quote at its end.',
      tryThis: 'Close the text with the same quote. For a text of several lines, use three quotes.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /expected ':'/,
    explain: {
      what: 'The colon is missing at the end of this line.',
      tryThis: 'Lines with if, else, for, while, def and class end with :.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /cannot assign to/,
    explain: {
      what: 'The left side of = must be a name.',
      tryThis: 'Put the name on the left: total = price * 2. To compare, write ==.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /Maybe you meant '=='/,
    explain: {
      what: 'One = stores a value. A comparison needs two.',
      tryThis: 'Write == to compare.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /outside (function|loop)|not properly in loop/,
    explain: {
      what: 'return works only inside a function; break and continue only inside a loop.',
      tryThis: 'Check the spaces at the start of the line: it may be one level too far left.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /unmatched|does not match opening/,
    explain: {
      what: 'A closing bracket has no partner.',
      tryThis: 'Count the brackets on this line, and check their kind: ( ) [ ] { }.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /Missing parentheses in call/,
    explain: {
      what: 'print needs round brackets.',
      tryThis: 'Write print("Hi").',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /Perhaps you forgot a comma/,
    explain: {
      what: 'A comma may be missing between two values.',
      tryThis: 'Put a comma between the values.',
    },
  },
  {
    type: 'SyntaxError',
    pattern: /null bytes|invalid (non-printable )?character/,
    explain: {
      what: 'There is a character here that Python does not know, often from a copied text.',
      tryThis: 'Type the line again. Use straight quotes " and not curly ones.',
    },
  },
  {
    type: 'IndentationError',
    pattern: /expected an indented block/,
    explain: {
      what: 'After a line with a colon, the next line must start with spaces.',
      tryThis: 'Put four spaces at the start of the lines inside. If there is no code yet, write pass.',
    },
  },
  {
    type: 'IndentationError',
    pattern: /unexpected indent/,
    explain: {
      what: 'This line has too many spaces at its start.',
      tryThis: 'Start it in the same column as the line above.',
    },
  },
  {
    type: 'IndentationError',
    pattern: /unindent does not match/,
    explain: {
      what: 'The spaces of this line fit no line above it.',
      tryThis: 'Use four spaces for each level.',
    },
  },
  {
    type: 'UnboundLocalError',
    pattern: /./,
    explain: {
      what: 'The function changes a name that it also reads. So Python treats the name as a name of the call, and it has no value yet.',
      tryThis: 'Give the value to the function as a parameter, and give the new value back with return.',
    },
  },
];

export function explainError(error: PyError): Explanation & { where: string } {
  // Python adds hints such as "Did you forget to import 'math'?" only to the traceback.
  const text = `${error.message}
${error.traceback}`;
  const special = BY_MESSAGE.find((m) => m.type === error.type && m.pattern.test(text));
  // An error class that the program wrote itself: its message says the most.
  const own: Explanation | undefined = error.own
    ? { what: `The program raised ${error.type}, an error of its own.`, tryThis: `Read its message. To go on after it, catch it with except ${error.type}.` }
    : undefined;
  // A class without its own explanation is explained like the class above it.
  const kind = (error.kinds ?? []).find((name) => name !== 'Exception' && name in BY_TYPE);
  const base = special?.explain ?? own ?? BY_TYPE[error.type] ?? (kind ? BY_TYPE[kind] : undefined) ?? {
    what: 'Python stopped because of an error.',
    tryThis: 'Read the last line of the message. It names the problem.',
  };
  // An error in another file of the learner (a module of a project) names that file.
  const where =
    error.at && error.at.file !== 'main.py'
      ? `${error.at.file}, line ${error.at.line}`
      : error.line
        ? `Line ${error.line}`
        : 'Your code';
  return { ...base, where };
}
