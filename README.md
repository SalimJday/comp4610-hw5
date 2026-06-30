# COMP 4610 GUI I — HW5: A Bit of Scrabble with Drag-and-Drop

**Author:** Salim Jday
**Course:** COMP 4610 GUI Programming I

A bit of Scrabble on a single row of the board, built with jQuery UI drag-and-drop. Open `index.html` to play.

## Links

Live page (GitHub Pages):
https://salimjday.github.io/comp4610-hw5/index.html

GitHub repository:
https://github.com/SalimJday/comp4610-hw5

## Features

- Deals 7 random tiles in the real letter distribution.
- Drag tiles to the row to spell a word; tile values and bonus squares score live.
- Submit banks the score and returns your tiles (deck stays the same); each word scores once.
- Bad drops bounce back, placed tiles are fixed, and blanks let you pick a letter.
- Buttons: Submit, Recall, New Tiles, New Game.

## Sources

- Tile values/counts, tile images, the board squares, and the rack are all from
  the provided `graphics_data/` files (Prof. Jesse Heines).
- jQuery 3.7.1 and jQuery UI 1.13.2 (CDN).
