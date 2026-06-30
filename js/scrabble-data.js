/*
    File: js/scrabble-data.js
    GUI Assignment 5: Implementing a Bit of Scrabble with Drag-and-Drop
    Salim Jday, UMass Lowell Computer Science, Salim_Jday@student.uml.edu
    COMP 4610 GUI Programming I, Summer 2026
    Created June 24, 2026

    The bonus-square layout for the board. The tile point values and counts come from the provided file graphics_data/Scrabble_Pieces_AssociativeArray_Jesse.js, which the page loads before this one as the global ScrabbleTiles.

    Premium-square codes:
      ""   plain square (no bonus)
      "DL" double letter score (light blue) -- doubles that one letter
      "DW" double word score   (pink)       -- doubles the whole word
*/

// This matches the provided Scrabble_Board_OneLine.png sample exactly.
var SINGLE_LINE_LAYOUT = [
  "",
  "",
  "DW",
  "",
  "",
  "",
  "DL",
  "",
  "DL",
  "",
  "",
  "",
  "DW",
  "",
  "",
];
