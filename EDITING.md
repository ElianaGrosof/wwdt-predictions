# How to edit the WWDT story

This started from The Pudding's open-source Svelte starter (SvelteKit + Svelte 5 + d3) and has been set up for this story.

- **Words:** all of the words live in one Google Doc, written in ArchieML. You can add, move or delete copy anywhere in the doc.
- **Charts:** they're Svelte components. You place each one with a short tag in the doc.

- **Story doc:** a Google Doc. Its ID lives in `.env` as `GOOGLE_DOC_ID` (copy `.env.example`), so it stays out of the public repo.
- **Local copy of the same text:** `src/data/copy.aml`. Git ignores it, because it can hold draft notes inside `:skip` blocks.
- **Audio:** the clips are on a separate site, https://wwdt-predictions-audio.netlify.app, from the sibling folder `../wwdt-audio`. See section 7.

---

## 1. One-time setup

1. **Install Node 22 or newer.**
   - Easiest: download the "LTS" installer from https://nodejs.org.
   - Or, with Homebrew: `brew install node@22`.
   - Check it worked: `node -v` should print `v22…` or higher.
2. **Open Terminal in this folder and install the packages:**
   ```bash
   cd wwdt-svelte
   npm install
   ```
3. **Let the project read the Google Doc.**
   - In the doc, click **Share**, then under **General access** choose **Anyone with the link**, as **Viewer**.
   - The starter downloads the doc's text without signing in, so this setting is required.
   - Anyone who has the link can read the draft, `:skip` notes included. Between pulls you can switch it back to Restricted.
   - Put the doc's ID in `.env`: `GOOGLE_DOC_ID=…` (the long string between `/d/` and `/edit` in its URL).

## 2. Every editing session

Open two Terminal tabs in this folder.

```bash
# Tab 1: start the live preview, then open http://localhost:5173
npm run dev

# Tab 2: after you change the Google Doc, pull the new text
npm run gdoc
```

The page in your browser reloads by itself after `npm run gdoc`. Code changes reload too.

## 3. Editing without Google (optional)

Edit `src/data/copy.aml` in any text editor, then run `npm run aml`. The text format is the same.

Pick one source and stick with it. `npm run gdoc` overwrites what `npm run aml` produced, and the other way around. If you switch, copy the text over first.

---

## 4. How the story doc works

The doc is a list of blocks between `[+body]` and the closing `[]`, in the order they appear on the page. Text above `[+body]` is the page header.

```
title: How long does it take for a joke to become reality?
description: Text for link previews and search engines
dek: The subtitle under the title
byline:
note: The small grey bar at the very top (leave empty to hide it)

[+body]
text: A paragraph.
text: Another paragraph.
subhead: A bold section heading
quote: An indented, italic pull quote

{.scatter}
...chart settings...
{}
[]

footer: The note at the bottom of the page
```

### Shared chart labels: `{labels}`

Near the top of the doc, a `{labels}` block sets words used across several charts:

```
{labels}
exact: Exact or close        (legends, chips, tooltips: squares, scatter, arcs, topics, cards)
partial: Partially correct
none: No match               (squares legend and tooltip)
took: Took                   (scatter detail panel, "Took 1 day")
came_true: Came true:        (topic detail panel)
later: later                 (cards, "2 days later")
average: Average:            (scatter dashed-line label)
days: days                   (timeline counter)
audio_unavailable: Audio unavailable   (dimmed {play} buttons when a clip can't load)
{}
```

Every visible label is now in the doc. The only exceptions are numbers worked out from the data: percentages, counts, durations and dates.

### Text blocks

| You type | You get |
|---|---|
| `text: …` | A paragraph. One `text:` line per paragraph. |
| `subhead: …` | A section heading |
| `minorhead: …` | A smaller heading (h3), for sections inside a section |
| `bullet: …` | A bulleted list item. Consecutive `bullet:` lines make one list. |
| `quote: …` | An indented italic quote |
| `html: …` | Raw HTML, for rare cases |

### Formatting inside any text

| You type | You get |
|---|---|
| `**bold**` | **bold** |
| `*italic*` | *italic* |
| `[link text](https://example.com)` | a link |
| `{play:intro-question}` | a Play button for `intro-question.mp3` on the audio site |
| `line one{br}line two` | a line break inside the same paragraph, heading or field |
| `text: Intro. {bullet} one {bullet} two` | in a scrolly step card: the intro, then a bulleted list. Keep it all on one line. |

**Never start a line with `{`** (like `{br}` or `{bullet}` on a line by itself). ArchieML reads that as the start of a new block and cuts off everything after it. Keep these tags on the same line as the text, or write `\{bullet}` if a line must start with one.

**To add audio:** put the `.mp3` in `../wwdt-audio/public/`, redeploy the audio site (section 7), and write `{play:its-file-name}` wherever the button should sit, without the `.mp3`. A button whose file can't load is dimmed and shows the `{labels}` block's `audio_unavailable:` text. `{play}` buttons work anywhere in the story's text, including step cards.

### Chart blocks

Each chart is a `{.name}` … `{}` block. Move the whole block to move the chart, or delete it to remove the chart.

**`{.squares}`: the nested squares scrolly**
```
{.squares}
total_label: 3,306 predictions checked
none_label: of predictions never happened
partial_label: partially correct
box: About **1.6%** of predictions came true more or less as the panelist described.
[.steps]
view: square
text: Card text for this step…
view: split
text: …
[]
{}
```
- **Views,** in order: `square`, `split` (the smaller squares grow in), `none` (95.9% label), `partial` (arrow and 2.5% label), `exact` (plum box).
- **Order matters:** each view also shows everything before it.
- **Steps:** you can add more steps with the same view; the chart simply stays put while the text changes.

**`{.definitions}`:** the two definitions with color swatches. Fields: `exact:` and `partial:`.

**`{.scatter}`: the scatter plot scrolly**
```
{.scatter}
y_label: Time until it came true
x_label: When the prediction aired
hint: Text under the chart when nothing is highlighted
y_scale: log            (or: sqrt, linear)
ticks: Same day, 1 day, 1 week, 1 mo, 6 mo, 1 yr, 5 yrs, 15 yrs
[.steps]
view: shortest
text: …
view: average
group: exact
highlight1: 2020-02-01 | Maz Jobrani | Label text next to the arrow
highlight2: 2022-05-14 | Faith Salie | Label text next to the arrow
text: …
[]
{}
```
- **`view:` options:**
  - `shortest`: the fastest prediction (over 0 days)
  - `longest`: the slowest prediction
  - `average`: a dashed average line. Add `group: all`, `group: exact` or `group: partial`.
  - `all`: every dot in color
- **`ticks:`** renames the y-axis labels, bottom to top, separated by commas. It needs exactly one label per tick for the current `y_scale`: 8 for log and sqrt, 10 for linear. Otherwise the defaults are used.
- **`y_scale:`** picks the y-axis. `log` (the default) spreads out the many short waits, `sqrt` is the gentler squeeze from the prototype, and `linear` shows plain years.
- **Highlights:** `highlight1:` and `highlight2:` are optional, and work with any view. Each one points an arrow at one prediction: `air date | label`, or `air date | panelist | label`. The date can be off by up to 3 days. Add the panelist (a last name is enough) only when two predictions from the same episode came true, as on 2017-07-29. If an arrow is missing, the browser console (View → Developer → JavaScript Console) says why.
- **Adding and reordering:** add, remove or reorder steps freely.

**`{.zoomscatter}`: the zoom-out scatter with a zoom bar**
```
{.zoomscatter}
y_label: Time until it came true
x_label: When the prediction aired
readout: Showing waits up to
count_of: of
count_label: predictions shown
hint: Drag the dot, click the bar, or use the arrow keys to zoom yourself.
[.steps]
zoom: week
highlight1: 2016-07-30 | Adam Burke | Label text next to the arrow
place1: lr
text: Card text…
[]
{}
```
- **How it works:** each step zooms the y-axis out to one stop. The axis always starts at "Same day", and its top glides to the new stop, so gridlines slide down as the view widens. Dots already shown in an earlier step turn grey.
- **`zoom:` stops:** `week` (up to 7 days), `month` (1 month), `months` (6 months), `years` (2 years), `all` and `longest`. The last two come from the data: `all` tops out at the next whole year above about 103% of the longest wait (26 years now, for the 25.1-year Royal Navy wait), and `longest` at the next whole year above about 108% (28 years now), so the slowest dot sits about 90% of the way up with room for its label. `all` has no notch on the zoom bar, so it doesn't crowd `longest`. Add `stop_label:` to a step to rename its stop on the zoom bar.
- **Highlights:** `highlight1:`/`highlight2:` point arrows at predictions, as in `{.scatter}`. `place1:`/`place2:` set which side of the dot each label sits: `ul`, `ur`, `ll` or `lr`.
- **`view: mode`:** circles the busiest 16-day stretch of waits (now 0–15 days), dims every other dot, and labels the circle with its count. Words, with `{n}` filled in from the data: `mode_label:` (default `{n} predictions`, the dots in the circle). Optional: add `tail_label:` (for example `{n} took over two years`) to draw an arrow at the top pointing up off the chart at the waits over two years, shown while the axis tops out under two years. With no `tail_label:` (or `tail_label: no`), there's no arrow.
- **`view: tail`:** outlines every wait over two years (more than 730.5 days, the 155 in the story) with the same smooth outline as the mode circle, dims every other dot, and labels the outline with its count just above its sloping top edge. Pair it with `zoom: longest` so every one of those dots is on screen. The outline fades in once the zoom arrives. Words: `tail_label:` (default `{n} predictions took more than two years`; `tail_label: no` hides the label).
- Both counts follow the legend filter.
- **Plain explore step (the last one now):** `view: all`, `zoom: all` and `wide: yes`, with no `text:`, `cue:` or highlights. It shows just the whole chart, full width on desktop, every dot in full color, with no card, words or arrows. Hover popups and click-for-details still work. Any step with no `text:` has no card; `wide: yes` doesn't need a cue. Scrolling past the last step keeps its view.
- **`wide: yes`, `cue:`, `cue_dot:`, `cue_place:`, `cue_hide:`** (optional): `wide: yes` slides the chart out to the full screen width on desktop. `cue:` draws reader instructions as an arrow label pointing at the `cue_dot:` prediction (`air date | panelist | label`), which grows and pulses; `cue_place:` picks its side (`ul`, `ur`, `ll`, `lr`) and `cue_hide: 2` fades it out 2 seconds after it draws. Cue and wide steps show every dot in full color.
- **Zoom bar:** readers can drag the dot, click anywhere on the bar, click a stop's name, or use the arrow keys (Page Up/Down jump between stops). Letting go near a stop snaps to it and shows that step's arrows.
- **One stop per zoom level:** when several steps share a `zoom:` (now `longest` for the longest-wait, median and tail steps, and `month` for the Fauci and mode steps), the bar shows one notch and one label for that level. Clicking it, snapping to it after a drag, or Page Up/Down landing on it all go to the **first** step with that zoom, and its label (and `stop_label:`) comes from that first step. Scrolling still visits every step as normal.
- **Not in the doc:** the y-axis tick labels ("1 week", "1 mo", …) and the in-between readout values ("5 months") are set in `ZoomScatter.svelte`.

**`{.topiclanes}`:** the topic chart now on the page (`TopicLanes.svelte`). It is laid out like the scatterplots: each step's text is a card that scrolls up the left column while the chart stays put on the right (on phones the chart sticks to the top and the cards scroll over it). It steps through the views listed in `[.steps]` below: the topic bar chart with Politics as one bar, Politics on its own as lanes, a caption card, Politics split into Elections and Government & Politicians, the full bar chart with the two apart, then a short sequence on the fastest other topic (Sports) and one on the slowest (Media & Celebrity), and last a grid of small lanes charts, one panel per topic. In the lanes charts each prediction is a bar on a shared calendar, estimated taping date → the day it came true, packed into lanes inside its topic (how high a bar sits means nothing) and drawn like a horizontal flagpole: a solid block where it was made, then a pale run to the day it came true. Scrolling back up plays the steps in reverse. The chart sizes itself to the window. The details box opens under the section. The last `lanes` step has no card: the chart slides out to the full screen width, like the scatterplot's explore step. (The "Watch them wait" playback that used to sit under it is gone.)
- **Fields:** `title:`, `sub:`, `hint:` and `[.names]` as in `{.topics}`; `scroll_hint:`; `lanes_note:` (the line above the grid, on the full-width last step; keep it short, since on phones every line of it takes room from the grid).
- **Steps (`[.steps]`):** each step is a `view:` and a `text:` (the line above the chart). The chart moves to the next view with a timed animation as the reader scrolls on; scrolling back plays it in reverse. With reduced motion turned on in the reader's system settings, every change (steps, filters, topic picks) jumps instead of animating. Views:
  - `merged`: the bar chart by topic, with the `merge:` topics shown as one bar named `merged:`
  - `focus`: the same, with every other bar dimmed
  - `politics`: the merged bar alone, as a lanes chart
  - `caption`: the same chart, with the step's `text:` as its card
  - `split`: the merged lanes pull apart into one lanes chart per `merge:` topic, fastest on top, each with its median wait
  - `bars`: the full bar chart, every topic on its own bar
  - `topic_focus`: the full bar chart with every bar but one dimmed. Name the topic with `topic:` (its name on the page from `[.names]`, such as `Sports`, or its workbook name).
  - `topic`: that topic alone as a lanes chart, with its count and median wait (both follow the step's filter). `show:` sets the match filter for the step: `exact` (exact or close), `partial`, or `all` (the default). `caption:` is a second paragraph on the step's card, under its `text:`. A `topic` or `topic_focus` step with no `topic:` keeps the topic of the step before it, so to swap a sequence's topic, change the one `topic:` line on its `topic_focus` step (and retype the numbers in its texts and captions).
  - `lanes`: the grid, one small lanes chart per topic (see below)
  - A `lanes` step with no `text:` has no card and goes full width; any other step with no `text:` shows `scroll_hint:` as its card. With no `[.steps]` at all, the chart is the old two-step version: `bars` with `scroll_hint:`, then `lanes` with `lanes_note:`.
  - Each step gets about 0.8 screens of scrolling. Add, remove or reorder steps freely.
- **One data point per card:** any step can filter its view to the number or prediction its card mentions; the blocks it leaves out dim. `wait:` keeps a wait range (`within 6 months`, `under 1 month`, `over 5 years`, `more than 332 days`; a month is 30.44 days, a year 365.25; within/under include the end). `highlight:` keeps the predictions whose summary contains those words (several separated by `|`). `only:` keeps those topics and dims the rest. In the `politics`, `caption` and `split` views, `topic:` (separated by `|`) limits `wait:` and `highlight:` to those topics, so the other one stays fully lit. Example: `view: split`, `topic: Elections`, `wait: over 5 years`. The numbers in the card text are still typed by hand: if the data changes, recheck them.
- **The topic sequences now in the doc:** `topic_focus` → `topic` with `show: exact` and a caption → `topic` with `show: all` and a caption → `bars`, once for Sports (the fastest topic after Elections, which the Politics split already covers: median wait 332 days over all 17, 45 days over its 6 exact or close ones) and once for Media & Celebrity (the slowest: about 5.1 years over all 62, about 6.9 years over its 16 exact or close ones). Medians use the story's rule: estimated taping date (air date − 1 day before May 14, 2005, − 2 days after) to the day it came true. The numbers in the texts and captions are typed in the doc: if the data changes, recheck them. The label next to the chart works its own median out from the data.
- **The Politics split:** `merged:` is the name of the merged bar ("Politics") in the `merged`, `focus`, `politics` and `caption` views; `merge:` lists the workbook topics it is made of, separated by `|` (`Elections & Campaigns | Government & Political Figures`). After the split, those topics show under their `[.names]` (`to:`), so give them different names there. `median:` labels the median wait in the `split` and `topic` views ("Median wait: 6 months"; the duration is worked out from the data). The merged bar takes the color of its largest member. The numbers in the caption text are typed in the doc: if the data changes, recheck them.
- **The grid (`lanes`):** each topic gets a panel with its name, its count and its own calendar axis; every panel uses the same calendar (2000 to 2027), so bars line up across panels. Panels in a row share a height, set by the topic with the most lanes, and the lanes share out the sticky chart's height, so fewer topics (or fewer lanes, under the match filter) get taller panels and thicker bars, up to a cap (bar thickness and lane spacing are capped in `TopicLanes.svelte`, so one or two small topics can leave room under the grid): four columns on wide screens, three on medium ones, two on phones. The change from the bar chart moves each topic's blocks into its panel.
- **Topic filter (grid only):** `topic_filter_label:` ("Topics:") and `topic_all:` ("All topics") label a row of toggle buttons, one per topic in its color (names from `[.names]`). Readers can pick any number of topics; the grid reflows to show only those, bigger (one topic fills the width; two sit side by side, or stack on phones). Picking every topic, or "All topics", shows them all again. On phones the row scrolls sideways. It works together with the match filter. It shows only on the grid; the earlier steps always show every topic, and the reader's pick comes back when they return to the grid.
- **Match filter:** `filter_label:`, `filter_all:`, `filter_exact:` and `filter_partial:` label the All / Exact or close / Partially correct buttons (styled like the match buttons in "Want to explore more?"). It appears on the last `bars` step (after the scripted steps), and stays on the grid; it resizes the bars (and their counts) or, on the grid, hides the other level's bars and repacks each panel's lanes around the ones still showing (the bars glide to their new rows and the panels shrink to fit; All brings the full packing back), and changes each panel's count, keeping the topic colors. The scripted steps set it themselves: the Politics steps (`merged` to `split`) and `topic_focus` always show all predictions, and a `topic` step shows what its `show:` says, so the caption numbers stay true; after them the reader's own choice comes back. If the reader has picked something other than All, the buttons also show on the earlier `bars` steps, since those follow it.
- **To switch back to the flagpoles version,** rename the block to `{.topics}`. Its words have defaults in `Topics.svelte`.

**`{.topics}`:** the flagpoles version of the topic chart (not on the page right now), played as a short scene: the topic bars pull apart, each bar splits into a "pole" of blocks (one per prediction, oldest on the left), and every block raises a flag as tall as its wait. It plays once when the chart scrolls into view.
- **Fields:** `title:`, `sub:` and `hint:`, the text in the panel before anything is clicked.
- **Scene words:** `play:` (replay button), `back:` (button that runs it back to the bars), `order:`, `order_date:` and `order_wait:` (the toggle that reorders each pole), `note:` (under the chart) and `[.steps]`, the four captions shown as the scene runs, one per stage.
- **Not in the doc:** sizes and timing are set in `Topics.svelte`. Flag height is the wait from the estimated taping date, on one even scale shared by every topic (the tallest flag is the longest wait).
- **Topic names:** set under `[.names]`. Each pair maps a workbook topic name (`from:`) to the name on the page (`to:`). Give two topics the same `to:` to merge them into one bar. (In `{.topiclanes}`, Politics is merged only during its scripted steps: see `merged:` and `merge:` above.) 

**`{.timeline}`: the scroll-linked timeline for one prediction**
- `start:` and `end:` are dates as `YYYY-MM-DD`.
- `start_label:` and `end_label:` label the two ends.
- `before:`, `quote:` and `after:` are the text. `after` fades in when the line reaches the end.
- `hint:` is the small "keep scrolling" text.

To feature a different prediction, copy the whole block and change its dates and text.

**`{.arcs}`:** the arc chart. Fields: `subhead:`, `text:` and `caption:`.

**`{.highlights}`:** the grid of cards. Fields: `title:`, `sub:`, then `[.cards]`, which holds one card per group of lines:
```
title: Goat sauna
who: Tom Papa
aired: 2023-06-10
happened: 2026-01-31
prediction: Goat sauna.
outcome: What actually happened…
match: partial          (or: exact)
```
"2½ years later" is worked out from the two dates.

**`{.opener}`: the "Did this prediction come true?" quiz right after the intro**
```
{.opener}
ask: Did this prediction come true?
yes: Came true                  (button, and the word in "You guessed “came true”")
no: Never happened
hint: Answer to keep reading    (small line under the buttons)
asked: Peter Sagal asked,       (label before the air date)
answered: answered              (label after the panelist's name)
stamp_label: This prediction    (small line on the stamp)
stamp_yes: Came true            (stamp word, plum)
stamp_no: Never happened        (stamp word, light gray)
guessed: You guessed
bridge: Try again!              (heading between the two questions)
bridge_note: Here’s another one.
sources_label: Sources:
skip: Skip quiz                 (small link above the first question: opens everything without answering; leave empty to hide)
lock: Answer to keep reading    (under the quiz until both are answered)
coming_soon: Audio unavailable   (shown on a dimmed button when a clip can't load)
[.questions]
id: 2004-07-17                  (air date; also names the audio files)
aired: July 17, 2004
came_true: no                   (yes or no: picks the stamp)
question: …
panelist: Charlie Pierce
prediction: …
wait:                           (plum tag in the band, e.g. "4 years, 9 months, 8 days later"; leave empty to hide)
explanation:                    (paragraph under the band; empty to hide)
sources:                        ([Name](https://…) links; empty to hide)
after: …                        (bold line under the explanation)

id: 2018-02-10
…
[]
{}
```
- **Order:** questions appear in the order listed. You can add a third; each one unlocks after the one before it.
- **Gate:** everything after this block in the doc stays blurred until every question is answered.
- **Audio:** `quiz/<id>-q.mp3` on the audio site (question) and `<id>-<panelist-name>.mp3` (answer, lowercase with dashes, e.g. `2004-07-17-charlie-pierce.mp3`; a leading “Panelist” in the doc is left out). Missing files show a dimmed button.
- **End quiz:** the mannequin question (`2018-02-10`) is in the end quiz's `[.exclude]` list so readers don't see it twice.

**`{.quiz}`: the "which predictions came true?" quiz at the bottom**
- **Questions:** each visit draws `count:` questions (10) at random from `src/data/quiz.json`: the 229 questions where at least one panelist's prediction came true (exact, close or partial) and at least two panelists answered. Answer order is shuffled too. Any prediction that came true, even partly, counts as right.
- **Words:** every label on screen is a field in the block: `title:`, `ask:`, `right:`, `wrong:`, the stamps (`stamp_true:`, `stamp_partial:`, `stamp_none:`), the reveal tags (`tag_true:`, `tag_partial:`, `later:`), buttons (`next:`, `back:`, `finish:`, `play_again:`) and the four end-of-quiz lines (`end_high:` 90%+, `end_good:` 60%+, `end_mid:` 30%+, `end_low:`).
- **Skipping questions** that already appear elsewhere in the story: list their ids (the air date) under `[.exclude]`, one per line with a `*`:
  ```
  [.exclude]
  * 2022-04-09
  * 2006-10-28
  []
  ```
- **"What happened" lines** are the first sentence of `outcome_notes` from the workbook. To rewrite one, edit `out` in `src/data/quiz.json`.
- **Audio:** put clips in `../wwdt-audio/public/quiz/` and redeploy the audio site, named by the question's air date: `2022-04-09-q.mp3` for Peter's question, and `2022-04-09-alonzo-bodden.mp3` for a panelist's answer (name in lowercase, dashes for spaces and punctuation, no accents). Buttons whose clip can't load are dimmed and show `coming_soon:`.

**`{.timelinetable}`: "Want to explore more?" list at the very end, after the quiz**
```
{.timelinetable}
title: Want to explore more?
sub: Intro line under the heading
pick_topic: Pick a topic:
pick_match: Or by
exact: Exact or close
partial: Partially correct
made: Made                      (column heading)
prediction: Prediction          (column heading)
scale_end: 10 yrs               (label at the end of the bar scale)
note: Small line under the list
{}
```
- Every matched prediction in taping order, grouped by year, each with a bar for its wait on an even 0–10 year scale. Waits over 10 years (5 of them) run to the edge with a pointed end; the exact wait is printed beside every bar.
- Topic buttons color the bars by topic; the match buttons color them plum / lagoon. Picking one clears the other. Topic names follow the `{.topics}` block's `[.names]`.
- Hover a row for the popup; click for the details box under the list. Code: `src/components/TimelineTable.svelte`.

### ArchieML gotchas

- **Lines that look like fields.** A line that starts with `word:` becomes a field. If a paragraph needs to start with something like "Update: …", write `text: Update: …`, which is fine because only the first colon counts.
- **Lines starting with `[`, `{` or `*`** have special meaning. Keep text after a `text:` key.
- **Long paragraphs** must stay on one line. Google Docs wraps them visually, which is fine; just don't press Enter inside a paragraph.
- **Smart quotes and apostrophes** are fine.

---

### Popups and the details box (scatter and topic bars)

- **Popup words:** the `{popup}` block near the top of the doc.
  - `same_day`: the band text for zero-day waits.
  - `more`: the "More details" link.
  - `ticks`: the five labels on the arch's ruler (1 mo … 18 yrs).
- **Details box words:** the `{details}` block. It holds every field label (How close, Predicted, Happened, Time between, Question, Prediction, Sources), the two match names and `category`, which is read out by screen readers before the topic box.
- **Summaries:** the short popup summaries are the `s` field in `src/data/matches.json`, one per prediction. The same file also holds:
  - `level`: Exact, Close or Partially correct.
  - `src`: the outcome source links.
- **Code:**
  - `src/utils/popup.js` holds the HTML for both parts.
  - `src/components/PredictionPopup.svelte` and `DetailBox.svelte` show them.
  - `src/utils/popupController.svelte.js` handles hover, click and keyboard.
  - The design reference is `Code/popup-prototypes/final/index.html`.

## 5. Changing how things look

| What | Where |
|---|---|
| Colors (palette, plum and lagoon, lines, background) | `properties/wwdt.json` and `properties/category.json` (topic slots: clay, lagoon, violet, moss, cornflower, wine, marigold, teal), then run `npm run style`. CSS and JS update together. |
| Fonts, text sizes, cards, buttons, the shared scrolly layout | `src/styles/story.css` |
| One chart's look or behavior | its file in `src/components/`: `Squares.svelte`, `Scatter.svelte`, `Topics.svelte`, `Timeline.svelte`, `Arcs.svelte`, `Highlights.svelte`, `Quiz.svelte`, `Definitions.svelte`, `TimelineTable.svelte` |
| How the doc becomes the page | `src/components/Index.svelte` |
| Text formatting rules and date helpers | `src/utils/story.js` |

### Adding a new kind of chart or element

1. Create `src/components/MyThing.svelte`. Its props are the fields you'll write in the doc.
2. Register it in `src/components/Index.svelte`: import it, then add `mything: MyThing` to `blocks`.
3. In the doc, write `{.mything}` … fields … `{}` wherever it should appear.

For a scroll-driven chart, copy the pattern in `Squares.svelte`:
- The steps go in `.steps` inside `<Scrolly bind:value={active}>`.
- The chart goes in `.figure`.
- The active step's `view` decides what the chart shows.

## 6. Data

- **`src/data/matches.json`:** the 256 charted predictions that came true at least in part (81 exact or close, 175 partially correct). The workbook has 257: one Close match (2007-09-08, Amy Dickinson, geese) has no outcome date, so it can't be charted. It's built by `tasks/build-data.py` from `outputs/recheck-20261202/WWDT Predictions - Recheck working copy.xlsx`. The longest wait is about 25.1 years (9,174 days: 2000-06-03, Roxanne Roberts, Royal Navy). Its fields are:
  - `a`: original air date, also used as the episode key
  - `b`: outcome date
  - `br`: outcome date at the precision the workbook records
  - `m`: `e` exact, `c` close or `p` partial
  - `who`, `q`: question, `p`: prediction, and `cat`: topic
  - `s`: popup summary, `level`: Exact, Close or Partially correct, `src`: source links, `why`: outcome explanation
- **`src/data/quiz.json`:** the quiz questions, built from the same workbook (all predictions for each question with at least one match).
- **`src/data/panelists.json`:** each panelist's overall record (exact or close / partially correct / total assessed), shown under "Who predicted it?" at the bottom of the details box in the final "Want to explore more?" table only (the `who` prop on DetailBox). Rebuild with `python3 tasks/build-panelists.py "<path to WWDT Predictions - Current.xlsx>"`.
- **`src/data/summary.json`:** the counts behind the squares (82 exact or close / 175 partially correct / 3,058 no match), from the workbook's `match_level_simplified`. These count all 257 workbook matches, including the one with no outcome date.
- **`tasks/summaries_new.json`:** popup summaries (`s`) for predictions added in the 2026-12-02 recheck, as a list of `{a, who, p, s}` (air date, panelist, prediction text, summary). Summaries aren't in the workbook: `build-data.py` keeps each existing summary from `matches.json` and looks up new matches here, and fails if any match has no summary. To summarize a newly matched prediction, add an entry here and rebuild.
- **Updates:** if the workbook changes, regenerate these files (and `panelists.json`). Ask Claude to re-export them.

Durations count calendar days from the estimated taping date to the outcome date. The story estimates taping as one day before Saturday broadcast for episodes before May 14, 2005, and two days before broadcast from May 14, 2005 onward. The early rule comes from a [2002 description of Friday studio recordings](https://lasvegassun.com/news/2002/oct/03/carry-that-wait-npr-loosens-up-with-popular-quiz-s/). May 14 is the [first air date in the regular Chase Auditorium run](https://reports.wwdt.me/shows/show-notes), and [Peter Sagal described Thursday as the regular taping day](https://www.kqed.org/about/4343/interview-peter-sagal). These are schedule estimates and individual tapings can differ.

For calculations, month-only outcomes use the 15th, year-only outcomes use July 1, and outcomes with multiple dates use the first listed date. Details display the recorded outcome precision. Scatterplot x-axes, quiz IDs and audio filenames still use the original air date.

## 7. Publishing

The story and its audio are two separate Netlify sites, so the audio can come down without touching the story.

| | Story | Audio |
|---|---|---|
| Folder | `wwdt-svelte` | `../wwdt-audio` |
| Live URL | https://wwdt-predictions.netlify.app | https://wwdt-predictions-audio.netlify.app |
| Netlify project | `wwdt-predictions` | `wwdt-predictions-audio` |
| GitHub | `wwdt-predictions` (public) | `wwdt-predictions-audio` (private backup) |

**Update the story:**
```bash
npm run gdoc                 # pull the latest text
npm run build                # static site in build/
npm run preview              # check it at http://localhost:4173
npx netlify-cli deploy --prod --dir build --site wwdt-predictions
git add -A && git commit -m "…" && git push
```
To deploy on every push instead, run `npx netlify-cli init` once in a terminal and connect the GitHub repo. `netlify.toml` already holds the build settings.

**Update the audio:** add or replace files in `../wwdt-audio/public/`, then, from `../wwdt-audio`:
```bash
npx netlify-cli deploy --prod --dir public --site wwdt-predictions-audio
```

**Take the audio down:** deploy an empty folder to the audio project. Don't delete the project: that would free its address (`wwdt-predictions-audio.netlify.app`) for someone else to claim and serve their own audio behind the story's buttons.
```bash
mkdir -p /tmp/empty && echo '<!doctype html><title>Gone</title>' > /tmp/empty/index.html
npx netlify-cli deploy --prod --dir /tmp/empty --site wwdt-predictions-audio
```
The story stays up, and every audio button dims and says "Audio unavailable." Browsers that already played a clip may keep a cached copy for up to a day. A browser that saw a clip as missing may keep showing it as unavailable for up to a day after you restore it. To bring the audio back, redeploy `public/` (see above), or roll back to an earlier deploy in Netlify's Deploys tab. To delete the audio project for good, first point the story somewhere you control: change the address in `src/utils/audio.svelte.js` (or build with `VITE_AUDIO_BASE=…`) and redeploy the story.

**Settings in `.env`** (git ignores it; see `.env.example`): `GOOGLE_DOC_ID`, and optionally `VITE_AUDIO_BASE` and `VITE_SITE_URL`.

## 8. Notes

- The Pudding's own logo and fonts aren't used, since they need permission. The fonts are Libre Franklin and Source Serif 4 from Google Fonts.
- `HANDOFF.md` in `../scrollytelling-prototype/` (not in this repo) explains the early design and data decisions.
- **Version history:** the public repo starts at the published version. The full earlier history is saved as a git bundle in `Archive/backups/` (outside the repo).
