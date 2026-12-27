export const categories = [
  "All tools",
  "Calculators",
  "Text & code",
  "Images",
  "PDF & files",
  "Converters",
  "Audio & video",
  "Productivity",
  "Everyday",
  "Design",
  "Developer",
  "Games",
];
export const list = [];
export function add(group, category, rows) {
  for (let row of rows.trim().split("\n")) {
    let [id, name, icon, color, desc, features] = row.split("|");
    list.push({
      group,
      category,
      id,
      name,
      icon,
      color,
      desc,
      features: features.split(","),
    });
  }
}
add(
  "core",
  1,
  `calculator|Calculator|calculator|purple|Solve everyday math, fractions and scientific expressions.|Basic,Scientific,Expressions,Percentage,Fraction,Trigonometry,Logarithm,Factorial,LCM,GCD,Prime factors,Matrix,Number bases`,
);
add(
  "text",
  2,
  `text|Text Studio|type|blue|Count words, change case and clean up your writing.|Word counter,Character counter,Reading time,Uppercase,Lowercase,Title case,Sentence case,camelCase,PascalCase,snake_case,kebab-case,Constant case,Alternating case,Invert case,Remove spaces,Trim whitespace,Remove empty lines,Remove line breaks,Remove duplicates,Remove punctuation,Remove numbers,Remove emojis,Remove accents,Sort lines,Shuffle lines,Reverse text,Reverse words,Reverse lines,Number lines,Add prefix and suffix,Replace,Split and join,Extract emails,Extract URLs,Extract numbers,Extract hashtags,Word frequency,Compare,Palindrome,Anagram,Strikethrough,Bold Unicode,Morse code,Lorem ipsum`,
);
add(
  "image",
  3,
  `image|Image Studio|image|green|Resize, compress, edit and convert images in bulk.|Convert,Compress,Edit,Crop,Rotate,Flip,Filters,Watermark,Metadata,Remove background,Compare,PNG to JPG,JPG to PNG,WebP,HEIC to JPG,AVIF,Icons,Social sizes,Resize,Upscale,Meme generator,Blur face,Animated GIF,HTML to image`,
);
add(
  "files",
  4,
  `pdf|PDF Studio|file-text|red|Merge, split, reorder and convert PDF pages.|Merge,Split,Extract pages,Reorder,Rotate,Delete pages,Duplicate,Watermark,Page numbers,Images to PDF,PDF to JPG,PDF to PNG,PDF to text,Compress,Metadata,Text to PDF,Sign`,
);
add(
  "core",
  5,
  `units|Unit Converter|arrow-right-left|orange|Switch between units of length, weight, temperature and more.|Length,Weight,Temperature,Area,Volume,Time,Speed,Data,Power,Energy,Pressure,Force,Angle,Frequency,Fuel,Data rate,Voltage,Current,Resistance,Acceleration,Density,Shoe size`,
);
add(
  "core",
  8,
  `random|Random Picker|dices|pink|Flip a coin, roll dice, spin a wheel or pick a winner.|Coin toss,Dice,Number,Wheel,Winner,Teams,Shuffle,Yes or no,Letter,Date,Color,Emoji,Question,Challenge,Rock paper scissors`,
);
add(
  "files",
  8,
  `qr|QR & Barcode|qr-code|purple|Create and scan QR codes and barcodes.|Text,Website,WiFi,Email,Phone,SMS,WhatsApp,UPI,Location,Contact,Barcode,Scan`,
);
add(
  "live",
  7,
  `clock|Clock & Timer|timer|blue|Start a stopwatch, countdown or focus session.|Timer,Stopwatch,Pomodoro,Intervals,World clock,Alarm`,
);
add(
  "media",
  6,
  `audio|Audio Studio|audio-lines|green|Trim, mix, convert and adjust audio tracks.|Convert,Compress,Trim,Volume,Speed,Reverse,Loop,Merge,Normalize,Fade,Channels,Pitch,Remove silence,Waveform`,
);
add(
  "media",
  6,
  `video|Video Studio|clapperboard|pink|Cut videos, shrink files and extract audio or frames.|Convert,Compress,Trim,Resize,Crop,Rotate,Flip,Speed,Reverse,Loop,Mute,Extract audio,Thumbnail,GIF,Merge`,
);
add(
  "design",
  9,
  `color|Color Studio|palette|orange|Mix colors, build palettes and check contrast.|Picker,HEX to RGB,HSL,CMYK,Gradient,Contrast,Shades,Complementary,Image palette,Screen picker`,
);
add(
  "files",
  4,
  `archive|File Studio|folder-archive|blue|Zip, extract, rename, split and inspect local files.|ZIP,Unzip,Rename,Inspect,Duplicates,Split,Join,Base64,Decode Base64,Gzip,Gunzip`,
);
add(
  "core",
  1,
  `graph|Graph & Equations|chart-spline|green|Plot functions of x and solve polynomial equations.|Plot,Quadratic,Linear,Derivative,Integral,Matrix inverse,Matrix determinant,Transpose`,
);
add(
  "core",
  1,
  `statistics|Statistics|chart-no-axes-column|blue|Explore distributions, averages and probability.|Mean,Median,Mode,Variance,Standard deviation,Quartiles,Permutation,Combination,Probability`,
);
add(
  "core",
  5,
  `numbers|Number Converter|binary|pink|Convert bases, Roman numerals and number formats.|Binary,Decimal,Hexadecimal,Octal,Roman numerals,Indian,International,Currency,Words`,
);
add(
  "live",
  7,
  `dates|Date & Age|calendar-days|purple|Count days, find ages and plan around working days.|Age,Date difference,Working days,Add days,Leap year,Week number,Countdown,Calendar,Time difference,Time zone`,
);
add(
  "text",
  2,
  `speech|Speech Studio|mic|pink|Read text aloud or dictate in English.|Read aloud,Speech to text,Pitch,Voice,Rate`,
);
add(
  "text",
  2,
  `code|Code Studio|code-xml|purple|Format, validate and compare code and structured data.|JSON,HTML,CSS,JavaScript,TypeScript,YAML,Markdown,Minify JSON,Compare,Regex,Markdown preview`,
);
add(
  "text",
  5,
  `data|Data Converter|table-properties|green|Turn tables and objects into CSV, JSON, YAML and more.|CSV,JSON,YAML,TSV,Excel,Markdown,HTML,SQL,XML,Transpose,Remove duplicates,Sort,Filter`,
);
add(
  "text",
  10,
  `encoding|Encoding Studio|braces|orange|Encode text, escape strings and inspect URLs.|Base64,URL,HTML entities,Unicode,Hex,Binary,JSON escape,Slug,URL parser,Remove tracking,UTM,WhatsApp,Email link,Unix timestamp,ISO date,UUID,Mock JSON,Meta tags,Robots,Sitemap,Cron`,
);
add(
  "text",
  10,
  `security|Password & Privacy|shield-check|green|Generate passwords, hash files and encrypt private text.|Password,PIN,Passphrase,Random string,SHA-256,SHA-384,SHA-512,Encrypt,Decrypt,Mask contacts`,
);
add(
  "files",
  4,
  `document|Document Studio|files|red|Read and convert text, Markdown and Word files.|TXT,DOCX,Markdown,HTML,PDF`,
);
add(
  "media",
  6,
  `record|Recorder|video|red|Capture your microphone, camera or screen.|Microphone,Camera,Screen,Screen with mic`,
);
add(
  "media",
  6,
  `music|Sound Lab|music|purple|Play tones, set a beat and measure tempo.|Tone,Metronome,Tap tempo,White noise,Brown noise,Piano`,
);
add(
  "text",
  6,
  `subtitles|Subtitle Studio|captions|blue|Shift timestamps and convert captions between formats.|SRT,VTT,Plain text`,
);
add(
  "design",
  3,
  `layout|Image Layout|layout-grid|purple|Arrange a contact sheet, collage or image grid.|Collage,Grid,Passport,Split,GIF`,
);
add(
  "design",
  9,
  `canvas|Design Studio|pen-tool|pink|Make posters, banners, memes and simple graphics.|Poster,Banner,Thumbnail,Meme,Business card,Certificate,Logo,Wallpaper,Social post,Profile picture`,
);
add(
  "design",
  9,
  `draw|Whiteboard & Signature|pencil|green|Sketch ideas, annotate an image or draw a signature.|Whiteboard,Signature,Annotate,Eraser`,
);
add(
  "design",
  9,
  `css|CSS Playground|panels-top-left|blue|Preview typography, gradients, shadows and layout CSS.|Shadow,Gradient,Border,Typography,Flexbox,Grid,Animation,Transform,Filter,Clip path,Glass,HTML,SVG`,
);
add(
  "design",
  9,
  `charts|Chart Maker|chart-pie|red|Visualize a table of values and download your chart.|Bar,Line,Pie,Doughnut,Scatter,Area`,
);
add(
  "live",
  7,
  `notes|Notes & Planner|notebook-pen|orange|Write notes, organize tasks and track time on this device.|Notes,Checklist,Tasks,Habits,Study plan,Journal,Events,Work log,Shopping,Budget,Workout`,
);
add(
  "live",
  7,
  `print|Printable Studio|printer|green|Prepare invoices, resumes, lists and printable worksheets.|Invoice,Receipt,Quotation,Purchase order,Resume,Cover letter,Checklist,Graph paper,Lined paper,Dot grid,Flashcards,Timetable`,
);
add(
  "live",
  8,
  `device|Device Tester|monitor|blue|Check your screen, keyboard, pointer and browser.|Device,Display,Keyboard,Mouse,Touch,Gamepad,Speakers,Camera,Microphone`,
);
add(
  "live",
  11,
  `games|Quick Games|gamepad-2|pink|Practice typing, reaction speed, memory and mental math.|Reaction,Click speed,Memory,Typing,Arithmetic,Tic tac toe,Guess,Scoreboard,Flashcards`,
);
import { forms } from "./forms.js";
for (let [id, [name, icon, color, desc, modes]] of Object.entries(forms))
  list.push({
    id,
    name,
    icon,
    color,
    desc,
    features: Object.keys(modes),
    category: 1,
    group: "forms",
  });

add(
  "extras",
  7,
  `budget|Budget Planner|wallet|green|Track monthly income, expenses, savings and assets.|Budget,Expenses,Subscriptions,Savings goals,Net worth
productivity|Task Board|columns-3|purple|Sort projects into a private, local Kanban board.|Kanban,To do,In progress,Completed
tracker|Habit Tracker|list-checks|orange|Mark daily progress on a weekly calendar.|Habits,Weight log,Water tracker,Study sessions
schedule|Timetable|calendar-range|blue|Plan study, work and events in a printable week.|Week,Study timetable,Travel itinerary,Events
citations|Citation Builder|book-open|pink|Format book references from author and publication details.|APA,MLA,Chicago`,
);
add(
  "extras",
  8,
  `shopping|Shopping List|shopping-cart|green|Plan purchases and compare your cart with a budget.|Grocery list,Quantity,Prices,Tax,Offers
recipes|Recipe Scaler|cooking-pot|orange|Resize a whole list of ingredients for new servings.|Servings,Scale ingredients,Shopping list
tournament|Tournament Planner|trophy|purple|Shuffle entrants into elimination rounds and pick winners.|Bracket,Random teams,Elimination,Seating
event|Guest Planner|party-popper|pink|Organize guest lists, tables and event spending.|Guest list,Random seating,Table plan,Cost per head
decision|Decision Matrix|scale|blue|Compare choices using your own weighted scores.|Weighted choice,Pros and cons,Ranking`,
);
add(
  "extras",
  10,
  `seo|SEO Preview|search|blue|Draft page titles, descriptions and sharing metadata.|Search preview,Open Graph,Meta tags
references|Web Reference|book-marked|green|Look up HTTP status codes, MIME types and key names.|HTTP status,MIME type,Keyboard codes,HTML entity
schema|Data Model Generator|database|purple|Turn a sample JSON object into a data model.|TypeScript,Python,SQL,Java,JSON schema
markup|Markup Builder|panels-top-left|pink|Generate HTML tables, forms and email signatures.|HTML table,Form,Email signature`,
);
add(
  "extras",
  2,
  `social|Social Text Studio|messages-square|pink|Draft short posts, tidy hashtags and build chapters.|Caption,Bio,Hashtags,Video chapters,Character limits
symbols|Symbol Library|smile|orange|Choose emojis, math signs, arrows and special characters.|Emoji,Math symbols,Arrows,Currency,Greek,Invisible space
reading|Reading Practice|book-open-text|green|Time a reading session and measure your pace.|Reading speed,Words per minute,Practice`,
);
add(
  "extras",
  11,
  `puzzles|Puzzle Studio|puzzle|blue|Solve a Sudoku, slide tiles or unscramble words.|Sudoku,Sliding puzzle,Word scramble,Number memory
pixels|Pixel Art|grid-3x3|pink|Paint pixel icons and mirrored patterns.|Pixel art,Mirror,Kaleidoscope
drawgame|Bingo Maker|grid-2x2|orange|Generate a random bingo card and mark called numbers.|Bingo,Printable card,Number draw`,
);
add(
  "extras",
  4,
  `filetools|File Privacy|lock-keyhole|purple|Encrypt a local file or restore it with your passphrase.|File encryption,File decryption,Compare files
reader|Local Reader|book-open|green|Read plain text and PDFs with adjustable views.|PDF viewer,Text reader,Search
scan|Photo Scanner|scan-line|blue|Turn a camera photo into a high contrast scan.|Camera,Grayscale,Threshold,Scan to PDF`,
);
add(
  "extras",
  9,
  `pattern|Pattern Studio|shapes|purple|Create repeatable dots, waves, blocks and line backgrounds.|Dots,Waves,Grid,Stripes,Noise
svg|SVG Studio|pen-tool|orange|Preview vector markup and export a raster copy.|SVG viewer,Path editor,SVG to PNG,SVG to JPEG`,
);
add(
  "extras",
  5,
  `sizes|Size Guide|shirt|pink|Compare approximate adult label sizes across regions.|Shoe sizes,Clothing sizes,US,UK,EU`,
);

add(
  "extended",
  4,
  `annotate|PDF Markup|highlighter|red|Draw, highlight, sign and add notes to PDF pages.|Annotate,Draw,Highlight,Signature,Text,Flatten
folders|Folder Analyzer|folder-tree|orange|Inspect storage by folder, find copies and export a file list.|Tree,Storage,Duplicate files,File list
pdf-forms|PDF Forms|clipboard-list|blue|Fill standard PDF form fields and export a flattened copy.|Fill PDF,Flatten,Form fields`,
);
add(
  "extended",
  6,
  `inspector|Media Inspector|film|purple|Preview local media, check duration and estimate bitrate.|Player,Duration,File size,Resolution,Playback speed,Frame capture,Bitrate`,
);
add(
  "extended",
  3,
  `compare|Image Comparison|columns-2|green|Slide between two photos and inspect pixel differences.|Before and after,Compare,Pixel differences
icons|Icon Generator|app-window|blue|Create favicon and app icon sizes from one image.|Favicon,ICO,PNG icons,App icon,Profile image`,
);
add(
  "extended",
  7,
  `multi|Multiple Timers|alarm-clock|purple|Run named timers together and pause them independently.|Countdowns,Kitchen timers,Reminders
flashcards|Study Cards|layers|orange|Practice questions, shuffle a deck and revisit missed answers.|Flashcards,Quiz,Spelling practice,Revision`,
);
add(
  "extended",
  8,
  `science|Science Reference|atom|green|Explore chemical elements and calculate molecular masses.|Periodic table,Molecular weight,Element search`,
);
add(
  "extended",
  11,
  `chess-clock|Chess Clock|clock|blue|Time two players with an optional increment per move.|Two players,Increment,Match timer
reaction|Aim Trainer|crosshair|pink|Practice pointer accuracy and measure your reaction speed.|Aim,Click accuracy,Reflexes`,
);
