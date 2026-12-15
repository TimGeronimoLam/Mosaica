# Mosaica: improvement plan and outlook

This document records where Mosaica stood in December 2026, what this round of work changes, and the directions worth exploring next.

## 1. Current state

Mosaica is a static Vite + React + TypeScript app (no backend) that turns photos into printable picture puzzles. It has nine modes: nonogram, colour nonogram, colour by code, mystery portrait, Fill-a-Pix, Logipix, Labymage, connect the dots and whodunit. It runs a capable photo pipeline (crop, background removal, face detail, line-art tracing, clean-up filters and touch-ups), saves to IndexedDB, prints single sheets and books, and ships in English and German.

**Strengths**

- A solid generator layer with unit tests, and seeded generation, so saved puzzles regenerate identically.
- A thoughtful print pipeline (A4/Letter, books, solutions at the back).
- The look is already consistent: warm paper background, an orange accent and a display font.

**Problems found**

| Area | Finding |
| --- | --- |
| Whodunit | The solver used "the victim was alone with exactly one person" as a constraint. Players read that line as the conclusion, so about 40% of cases had several valid floor plans. Fixed upstream in `905f350`. An independent brute-force check of every size (5–8) and difficulty now finds exactly one answer in 144 of 144 cases. |
| Nonogram / colour nonogram | Ambiguity is detected and outlined in the editor, but nothing fixes it. Printed puzzles can still have several answers or need guessing. |
| Logipix | No check at all. Paths of up to 12 cells cut from a picture can often be routed another way, or paired with a different number of the same value, and nothing noticed. |
| Fill-a-Pix, Labymage | Unique by construction: Fill-a-Pix uses a logic solver and gives away cells, and the maze is a spanning tree. They need a test that checks this independently. |
| Editor | The sidebar has five steps with more than 25 controls. Cropping appears both in the sidebar and in the photo view. The clean-up step shows ten sliders at once. |
| Mobile | It works, but the header is crowded (three nav links plus a language switch), and the editor is one very long page. |
| Brand | The logo is four coloured squares, which is generic and has nothing to do with puzzles. |
| Playing | Puzzles can only be printed. On a phone you can make a puzzle, but you cannot solve it there or send it to someone. |

## 2. Plan for this round

Work is done in this order. Each step is reviewed (tests, type-check, build, screenshots on desktop and phone) before the next starts.

1. **One answer in every mode**
   - Nonograms (both kinds): after the clues are computed, run line logic. Wherever it stalls, reveal one more cell as a printed *hint cell*, and repeat until line logic alone finishes the picture. This guarantees one answer with no guessing. Hint cells are printed (a filled square or a dot) and counted in the summary.
   - Logipix: a logic solver that lists every route of the right length from each number to a partner, then intersects and propagates. Wherever it stalls, the generator splits an ambiguous path into two shorter ones and tries again. The finished puzzle is then solvable by logic, pairing included.
   - Fill-a-Pix and Labymage: independent tests that brute-force small puzzles and check the maze is a tree.
2. **Simpler editor**: the photo clean-up controls go behind a "Fine-tune" disclosure. Cropping lives in the photo view only, with one button to it. Rarely used options are grouped as advanced. Whodunit is presented as its own kind of project.
3. **New logo and design polish**: a mosaic "M" that is itself a solved nonogram, used for the favicon, app icon, header and print footer. Also a tidier toolbar on phones and small consistency fixes.
4. **Play in the browser** (new): solve nonograms, colour nonograms, colour by code and Fill-a-Pix on screen, by mouse or touch. Includes cross marks, drag to fill, undo, progress saved per puzzle, a mistake check and a celebration when the picture appears.
5. **Share a puzzle by link** (new): the puzzle is compressed into the link itself, so it needs no server. Anyone who opens it can play it or print it, whatever the mode.
6. **Install as an app** (new): a web manifest and icons, so Mosaica can be added to a home screen.

### Status

All six steps are done, each in its own commits on `claude/mosaica-polish`:

| Step | Result |
| --- | --- |
| One answer | Nonograms get hint cells (on by default, *Guarantee one answer*); in testing, a 30×30 drawing needed none and a 30×30 noise picture needed 2, while 80×80 pure noise (the worst case) needs about 600. Logipix is solved by logic before it is shown. Brute-force tests cover small nonograms, Fill-a-Pix and Logipix, and a sweep of 144 whodunit cases found one answer in every one. The editor says *Solvable by logic* or *One answer*. |
| Simpler editor | Each sidebar step shows its main controls; the rest sit under *More options* or *Fine-tune by hand*. The phone editor page is about a third shorter. |
| Logo | A disc, half photo and half puzzle grid, in the header, favicon, app icons and book footer. |
| Play | Every type, by mouse and touch: drag along a line, mark empty, undo/redo, pinch zoom, two-finger pan, mistake check, saved progress, sticky clues on big boards; paths for Logipix, a traced route for Labymage, dots in order, tokens on the whodunit plan. |
| Share | Links for every mode (a 30×30 colour nonogram is about 550 characters); every link opens straight into play, with Print in its menu. |
| Install | Web manifest, maskable and Apple touch icons, theme colour. |

Saved mosaics keep their old behaviour: new settings get legacy defaults when a mosaic predates them, so everything regenerates exactly as it was saved.

### Polish round 2

- Less text: explanations moved into tooltips, and the gallery and book intros are gone. Difficulty choices are segmented buttons.
- Photo view: four tasks (Crop, Background, Detail, Outlines). Each shows only its own tools. The sidebar shows chips for what has been done instead of status rows.
- Play is a button in both editors. Books save themselves once they exist.
- The gallery marks solved puzzles with the best time. An empty editor offers three sample pictures.
- Clicking *New mosaic* on the new-mosaic page starts over.

## 3. Outlook: features and paths to explore

**Playing and sharing**

- A "no hints used" badge next to the best time. Puzzle-of-the-day built from a bundled image set.
- Keyboard play (arrow keys plus space/x) and on-demand hints that reveal one cell.
- Share sets: send a whole book as a link or a file and play it page by page.
- Hand-solve feedback: show the deduction behind a hint ("this row's 5 must cover these cells").

**Generation quality**

- Difficulty grading for nonograms from the line-solver trace (number of passes and the deepest deduction), shown as stars and used to sort books.
- Fewer hint cells: let the line solver use short contradiction checks (try a cell, see if a line breaks) before giving a hint away, and offer that as a harder difficulty.
- Colour by code: perceptual palette merging, so two near-identical greens become one code.
- Automatic threshold for the black-and-white modes, picked so the subject stays recognisable (mid-tone photos often lose their features at the default).
- Colour-blind-safe palettes, or a pattern per colour, for colour nonograms and colour by code.
- Presets: *For kids* (small, few colours, easy) and *Challenge* (large, hard), set in one click.
- Whodunit: themes (office, school, holiday home), more room kinds, user-drawn or photo objects, weapons and motives as a second layer, larger flats with two clues per person, and a printable "case file" layout.

**More puzzle types from a picture**

- Hashi or Slitherlink that trace the outline.
- Pixel sudoku (a 9×9 picture overlay).
- Spot-the-difference from a photo and a mutated copy.
- Jigsaw cut sheets.

**Platform**

- Offline support with a service worker, so the installed app opens without a network. The ML models already cache in the browser.
- Optional cloud sync and accounts (a small Cloudflare D1/R2 backend) so a library follows you between devices.
- Camera capture on phones (`capture` on the file input), straight into the editor.
- A5 booklet printing: pages ordered for folding, or two puzzles per A4 sheet.
- Print-on-demand books through a printing API, with a cover generated from the puzzles inside.
- More languages. The catalogue is typed, so adding one is mechanical.
- Classroom mode: a teacher makes a set, and students solve it in the browser with their progress reported back.

**Engineering**

- Move generation into a Web Worker, so big puzzles never block typing or dragging.
- Visual regression tests for the print sheets (Playwright screenshots).
- Split `styles.css` (2,800 lines) per component.
