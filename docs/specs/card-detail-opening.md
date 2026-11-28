# Opening and closing Card Detail

Status: Active (2026-10-23). Revised 2026-11-13: the canvas takes the
keyboard back without a ring. Revised 2026-11-21: the card of the file takes
the keyboard when Card Detail closes (D149).
Related: [architecture invariants](../harness/architecture-invariants.md#product-shell)
(the files a card and Card Detail show),
[generation cards](generation-cards.md) ("The player" and "The toolbar"),
public decisions D33, D34, D62, and D65

## Problem

On 2026-10-23 the user found that a double click that opens a card, and
closing Card Detail again, flashed once and felt abrupt. Recorded frame by
frame in the window, with the card of a 5 s video:

- **Opening.** The canvas was replaced at once by an empty Card Detail. It
  stayed empty for about 140 ms, nine frames, while the page that plays the
  video loaded, and then the video appeared at once.
- **Closing.** Card Detail went at once, and every card on the canvas was
  drawn anew. The video card showed an empty picture for a frame while its
  video loaded again.

The first answer moved the card's picture into Card Detail and back. The
browser draws such a move above the whole window, from the card's whole
rectangle: a card partly outside the canvas, or larger than it at a high
zoom, drew over the sidebar for the first frames of the move. The user found
that the motion slipped out of control. Card Detail now fades in and out
where it is.

The keyboard did not follow either. Opening Card Detail left the keyboard on
the canvas, so that typing right after Expand on a note went nowhere, and
Escape typed in a note's editor, an image, or a PDF did not close Card
Detail: those draw in webviews, whose keys do not reach the canvas.

## Scope

In scope: what the window shows from the moment Card Detail is asked to open
until it shows its file, and from the moment it is asked to close until the
canvas is back; and what becomes of the cards under Card Detail.

Also in scope: where the keyboard is when Card Detail has opened, and
Escape, which closes it.

Not in scope, and unchanged: what Card Detail shows (its header, badge, and
projections), navigation and its history, a folder's card (a double click on
it opens the folder's canvas), and switching Card Detail from one file to
another. A note's file opens over the note's canvas, and navigation never
shows the canvas of a folder under `.bh/` ([files in notes](files-in-notes.md),
rule 26).

## Terms

- **Drawn**: Card Detail shows its file: an image has loaded, a video has
  the frame where it starts, a sound knows its length.

## Required behavior

### Opening

- The canvas stays on screen as it is until Card Detail is drawn, and at most
  250 ms. No frame shows Card Detail without its image or its video.
- Card Detail then fades in where it is, over the canvas area, growing from
  98% of its size to its size, in 180 ms, slowing down. The card and the
  canvas do not move, and no frame draws anything of the transition outside
  the canvas area, wherever the card is and at any zoom. Card Detail opens
  the same way whether it was opened from its card, from Files, Search, or
  Quick Open.
- Card Detail fades in with what it shows of an image, a video, or a sound.
  An editor, such as that of a note, a PDF, and a book show themselves once
  the transition is over: the browser holds a transition up for the first frame
  of a webview that has just started (2 s for a note's editor, measured
  2026-10-23). So does a projection that is not drawn after 250 ms.

### Closing

- Card Detail fades out where it is, shrinking to 98% of its size, in
  150 ms, speeding up, while the canvas shows under it as it is.
- The cards under Card Detail stay as they were: no picture of an image or a
  video is drawn anew. Only the cards of notes are drawn again, so that they
  show what was written in Card Detail.
- The card of a video shows the frame where Card Detail's video stopped
  ([generation cards, "The player"](generation-cards.md#the-player)).
- A card whose file was written anew while Card Detail covered it, as by an
  edit ([editing media](media-editing.md)), is drawn anew when Card Detail
  closes: until its new picture can be drawn, it shows the picture it showed
  before, so that no frame shows it without one. Measured on 2026-10-27, per
  frame: a trimmed video's card and a cropped image's card had a picture on
  every frame of the close; before this, the video's card showed none for two
  samples, 18 ms, 36 ms into the fade.

### The keyboard

- Once Card Detail is drawn and its transition is over, it takes the
  keyboard: the editor of a note has the caret at the end of the note, so
  that what is typed goes on from there (for a note of only a title, the
  end of its title), and in the title line of a note without text, so that
  a new note opened large starts at its title
  ([a note's title names its file](note-title.md#the-title-line-and-the-text-under-it));
  the editor of another text has it at its start, or where it was opened,
  as from a result of Search; a video
  has it on its player, a sound on its waveform or its player, and an image
  on its picture, none of them with a ring (D100); a PDF and a book have it
  in their page; a world has it on its world view and a board on its board
  view, without a ring ([worlds](worlds.md#the-world-view),
  [boards](boards.md#the-board-view)). It does not when it was opened to keep the keyboard where it
  was, as a click in Files does, or when the keyboard went out of the canvas
  meanwhile.
- The editor of a note keeps the keyboard when the page it is drawn in loses
  the window's focus for a moment and gets it back: with nothing else in the
  page having taken the keyboard since, the editor takes it again, with its
  caret where it was. The window does this to a page as it gives it the
  keyboard: 50 ms after a page is focused it focuses its own body and then
  the page again. Measured before (2026-11-22): in 2 of 6 openings of a new
  note from its card in a fresh window, the editor took the keyboard inside
  those 50 ms and lost it 5 to 20 ms later, and the page that got the focus
  back had nothing focused, so what was typed went nowhere.
- Escape is no command: it belongs to what is open
  ([the keys of the canvas](canvas-keys.md#which-keys-are-commands)).
- Escape closes Card Detail, wherever in it the keyboard is: in its header,
  in the player, in a note's editor, in an image, in a PDF, in a book, or in
  the Sequence view ([Video Sequence](video-sequence.md#the-sequence-view)).
  What uses Escape itself takes it first: a menu or a list of the editor
  (slash, files, emoji, a block's or a table's menu), the Find, the lists, and
  several cursors of Source and of a diff in the [Changes view](changes-of-a-file.md), a selected face or object of
  the world view, which it clears first ([worlds](worlds.md#the-world-view)), a selected part or net and the ring of
  the board view, which it clears first ([boards](boards.md#the-board-view)), a field of its own,
  such as that of a link or the page number of a PDF, a menu or a dialog of
  the PDF viewer, the contents and the search of the book reader
  ([PDFs and books](documents-and-books.md#the-book-reader)), the
  composition of an input method, full screen, a drag in an editor of a video,
  an image, or a sound, which Escape ends first, a selected part of a
  sound, which it drops first, and the editing of a video, an image, or a
  sound, which it leaves first, back to viewing the file, wherever in Card
  Detail the keyboard is ([editing media](media-editing.md#the-keyboard)).
- Escape closes Card Detail also while what was just typed is being
  written. Closing saves the note first, and a save of the note's editor
  carries the text the editor last knew to be in the file; when an earlier
  save of the editor is written but its answer has not reached the editor,
  that text lags. The file holding a text the editor wrote, or the text the
  save brings, is no conflict; only a text the editor did not write is. A
  text the editor wrote counts until a text the editor did not write comes
  into the note, from another program or another view of the note: a save
  after it is judged against that text alone, so an earlier version that an
  agent puts back is never written over. The saves of one editor are
  written one at a time, in the order they were asked for. Before, Escape
  pressed while a save was being written was taken for a conflict: Card
  Detail stayed open, and the window said that the note could not be saved
  (2026-11-22).
- When Card Detail closes with the keyboard in it, the keyboard goes back to
  the card of its file, when the canvas shows that card, and otherwise to
  the canvas itself: the keys of the card work again, and Enter opens it
  again ([where the keyboard returns](keyboard-return.md#each-closing)).
- An overlay that closes over Card Detail gives the keyboard back to Card
  Detail: to what it shows, as when it opened, and a note keeps its caret.
- The canvas that holds the keyboard draws no ring: it is not a control, and
  its edges are Card Detail's. Grow Branch in a PDF gave the canvas the
  keyboard as Card Detail began to close, and the workbench's ring of a
  focused element showed along Card Detail's edges for two frames of the
  fade (2026-11-13, the launch film).
- Command-W closes Card Detail, as it closes a tab in VS Code, and not the
  window, which it closes when nothing at all is open.

### Motion and the window

- With reduced motion (`workbench.reduceMotion`, whose `auto` is the
  system's setting;
  [architecture invariants](../harness/architecture-invariants.md#product-shell)),
  nothing grows or fades: Card Detail appears and goes in one frame, and
  still no frame shows it empty.
- In a window that is not shown, Card Detail opens and closes at once.
- Opening or closing while a transition runs ends that transition at once,
  as if it had run to its end, and the new one starts from there.

## Limits

- While a transition runs, the browser gives every click to the window's
  root: a click then reaches nothing. Opening, that is the wait for Card
  Detail to be drawn, at most 250 ms, and 180 ms; closing, 150 ms. Keys go
  where the keyboard is. The smoke's own pointer input waits for a
  transition to end.

## Failure

A transition that the window cannot run, or that the browser stops, leaves
Card Detail open or closed as asked, at once. What Card Detail shows is never
lost to a transition: the transition only delays the frames, never the
navigation, which has already changed when it starts.

## Acceptance criteria

1. A double click on the card of a video: no frame between the double click
   and Card Detail drawn shows an empty Card Detail. The frames show the
   canvas, then Card Detail fading in over it, then Card Detail with the
   video at the frame its card showed. No frame draws anything outside the
   canvas area, also for a card that the sidebar half covers and at 200%
   zoom.
2. Closing that Card Detail: no frame shows the video card without its
   picture, and the video card is the same element before and after.
3. The same for the card of an image.
4. A note opened from its card with Expand, a line typed at once, Escape:
   the line is in the note, Card Detail closes, and the card shows the line
   when the transition ends; the transition did not wait for the note's
   editor.
4a. A title typed into a note's title line in Card Detail, and Escape as
   soon as the title is in the file, eight times over: each time Card Detail
   closes and the note takes the title's name, and nothing says that the
   note could not be saved.
5. Escape closes Card Detail with the keyboard in its header, the player of
   a video, an image, and a PDF, and the keyboard is on the card of the file
   again; with a menu of the note's editor open, it closes the menu only.
6. A file opened from Files: Card Detail fades in the same way.
7. With `workbench.reduceMotion` on: the frames go from the canvas straight
   to Card Detail drawn, and back.
8. Grow Branch in a PDF: on no frame from the press until the new note's
   title line has the keyboard does the element with the keyboard draw a
   ring (smoke step `pdf-grow-three-branches`).
9. A new note with a title typed on its card, opened with Expand in a fresh
   window, twelve times over: each time the note's editor has the keyboard
   within a second and keeps it for three; and a page of a note blurred and
   focused again from the window has its editor take the keyboard back at
   the caret it had.

## Verification

- Unit tests of the transition (`basehalfCanvasCardDetailTransition.test.ts`):
  that Card Detail alone has the transition's name, opening and closing, and
  a transition that a newer one ended leaves the name to it; that the update
  waits for the drawn signal at most 250 ms; that the transition says it runs
  until its animation has ended, after which Card Detail takes the keyboard;
  that reduced motion is a type of the transition, which stops its motion;
  and that without the browser's support, in a window that is not shown, and
  when the browser refuses, Card Detail is drawn at once. Unit tests of the
  pages' messages: the Escape of the pages of an image, a sound, and a PDF
  (`basehalfMediaViewState.test.ts`), and the request that gives the note's
  editor the keyboard (`basehalfMarkdownRichWebviewProtocol.test.ts`). Unit
  tests of a note's save (`basehalfMarkdownRichWebviewSaveCoordinator.test.ts`):
  a save whose earlier text lags a written save of the same editor is
  written, a save of the text the file holds writes nothing, and a text
  another wrote is still a conflict.
- In the window, recorded on every frame by the page itself (the screencast
  of the DevTools protocol sends no frames while a view transition runs):
  when each transition starts, when its animation runs, and when it ends, for
  the card of a video, of an image, and of a note, opening and closing; that
  the video card and its video element are the same before and after; with
  the transition slowed to 4 s, a screenshot of the whole window every
  700 ms, also from a card that the sidebar half covers and from a card
  larger than the canvas at 400% zoom, with nothing drawn outside the canvas
  area; the animations of each transition on every frame: 180 ms opening,
  150 ms closing, none with reduced motion (2026-10-23); and where the
  keyboard is after each opening, and what Escape does there, also with the
  slash menu of a note and the zoom menu of a PDF open. Before this change, the same video card showed
  nine frames of an empty Card Detail and, closing, one frame without its
  picture.
- Full screen is not tried in the window that the checks drive: on macOS the
  window's full screen is a space of its own, which a window in the
  background does not enter, so the request waits. That Escape leaves full
  screen and not Card Detail rests on the canvas, which closes nothing while
  an element of the window is full screen.
