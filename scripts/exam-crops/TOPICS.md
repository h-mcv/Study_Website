# Question bank and topics

`questions.py` turns the split reports into the bank the site ships in
`preview/src/features/papers/bank/`. Students browse and print whole questions.
Each question also keeps its parts, so study mode can ask one part on its own.
The bank holds positions on the original SEC papers. No new PDFs are published.

## Adding papers

Add the papers and schemes to the public archive, run `bank.py` and
`bank_review.py` as described in the README, then from this folder:

```sh
python -B questions.py extract results/bank01 ~/Downloads/sec-exam-papers-public
python -B questions.py todo results/todo
# write label files, then
python -B questions.py tag results/todo results/labels.txt
python -B questions.py build
node --test ../../tests/topic-worksheet.test.mjs
```

Set `revision` in `preview/src/features/papers/bank-pdf.ts` to an archive commit
that contains every paper in the bank. Positions are only right for those files.

## Splitting into parts

The first pass (`blind_pilot.py`, then `refine.py`) finds the parts of most
Leaving Certificate papers. `split.py` then divides the layouts it leaves whole.
The subjects it runs on are listed in `SPLIT`.

- Lettered questions with numerals under the letters (Junior Cycle subjects, and
  Leaving Certificate biology, chemistry, physics and business).
- Leaving Certificate geography: the 2A, 2B, 2C questions and numbered short questions.
- Leaving Certificate history: the documents-based questions, with the documents
  attached to every part.
- Leaving Certificate English: the two questions in each comparative mode, and
  one question per prescribed poet.

It splits only when every label runs in order on the paper and is found again in
the scheme; anything else stays one part. A figure that starts just above a label
is kept with that part. `extract`
prints how many were left whole, and why.

To add another subject with the same layout, add it to `SPLIT` in `split.py`,
then look at its parts beside their schemes before shipping. New parts need
topics, which `todo` will list.

## Pictures

`figures.py` shows an image picture whole or not at all. A picture that starts
beside a crop's words, or just under a lead-in that points to it, is shown once
and complete. One that only spills in from a neighbour is cut out of the strip,
never at the cost of a word. Drawings made of lines are not moved, because they
cannot be told from tables and answer boxes reliably.

## Choosing topics

Topics come from reading the question, not from keywords. The names allowed for
each subject, level and course are in `topic-lists.json`. `todo` prints one file
per list, with the topics numbered and each question's wording. A label line is
the question number, a space, then one field for the whole question or one field
per part separated by `/`.

- `3,7` gives a part topics 3 and 7.
- `0` leaves a part without a listed topic, such as a drama text no list names.
- A trailing `*` marks a part that needs an earlier answer, so study mode will
  not ask it alone.

Several entries can share a line, separated by `;`. Tag what the part asks
the student to know. Use at most a few topics, and prefer the most specific one.
Read a sample of each subject on the site afterwards. Labels are kept in
`topic-tags.json` against stable part IDs, so correcting one is a one-line edit
followed by `build`.

## Courses

Biology, business, chemistry and physics change from the 2027 papers. Earlier
papers are old course. When the first new papers arrive, add that course's topic
list to `topic-lists.json` as `higher-new-course` and `ordinary-new-course`;
`lists_for` picks it from 2027. The site shows a course filter once a subject has
both.

## What is left out

- Questions that are only listening parts, because the recordings are not held.
- Parts that need audio, a separate map, photograph, booklet or text sheet, or
  an earlier answer are still shown with their question but never asked alone.
