/*
    File: js/scrabble.js
    GUI Assignment 5: Implementing a Bit of Scrabble with Drag-and-Drop
    Salim Jday, UMass Lowell Computer Science, Salim_Jday@student.uml.edu
    COMP 4610 GUI Programming I, Summer 2026
    Created June 24, 2026

    The whole game for the single row of the Scrabble board. The user drags tiles
    from the rack onto the row to spell a word and it is scored. Tile values come
    from the provided ScrabbleTiles file, the bonus layout from js/scrabble-data.js.
*/

var HAND_SIZE = 7;
var TILE_PATH = "graphics_data/Scrabble_Tiles/";
var SQUARE_PATH = "images/";

// game state, reset by newGame()
var layoutGrid; // the board as a 1-row grid of premium-square codes
var numRows, numCols; // board size (numRows is always 1 here)

var bag; // letter -> how many of that tile are still in the bag
var bagCount;

var handTiles = []; // letters currently on the rack
var placedTiles = []; // tiles placed on the board this round (not yet scored)
var boardState = {}; // squareId -> true when that square is filled

var totalScore = 0;
var wordsPlayed = 0;
var playedWords = []; // the words already played this game (no repeats allowed)

var blankCallback = null; // what to do once the blank-letter dialog closes

// called by the page with the single-line layout (a flat array of 15 codes)
function initScrabble(layout) {
  // treat the line as a board with one row so the row/column code below works
  layoutGrid = [layout];
  numRows = 1;
  numCols = layoutGrid[0].length;

  buildBoard();

  // wire up the buttons once
  $("#submitBtn").on("click", submitWord);
  $("#recallBtn").on("click", recallTiles);
  $("#redealBtn").on("click", redealHand);
  $("#newGameBtn").on("click", newGame);

  newGame(); // fill the bag, deal the first rack, and zero the scoreboard
}

// draw the board as rows of square <div>s, each one a drop target
function buildBoard() {
  var $board = $("#board").empty();

  for (var r = 0; r < numRows; r++) {
    var $row = $('<div class="board-row"></div>');
    for (var c = 0; c < numCols; c++) {
      $row.append(makeSquare(r, c, layoutGrid[r][c]));
    }
    $board.append($row);
  }
}

// build one board square as a droppable image (sliced from the provided
// Scrabble_Board_OneLine.png).
function makeSquare(row, col, code) {
  var $sq = $('<div class="square"></div>')
    .attr("id", squareId(row, col))
    .data("row", row)
    .data("col", col);

  $sq.append(
    $('<img class="square-img" />')
      .attr("src", squareImageSrc(code))
      .attr("alt", squareAlt(code)),
  );

  // only accept a tile when the drop is legal, so jQuery UI bounces illegal or
  // off-board drops back to the rack. row/col tell us which square was used.
  $sq.droppable({
    accept: function () {
      return isLegalSquare(row, col);
    },
    hoverClass: "square-hover",
    activeClass: "square-legal",
    tolerance: "intersect",
    drop: function (event, ui) {
      handleDrop(ui, row, col);
    },
  });

  return $sq;
}

// redraw the rack from handTiles, called whenever the hand changes
function renderRack() {
  var $rack = $("#rackTiles").empty();
  for (var i = 0; i < handTiles.length; i++) {
    $rack.append(makeRackTile(handTiles[i], i));
  }
  updateScoreboard();
}

// one draggable rack tile, its index is stored on it so the drop handler knows
// which tile was dragged (matters with duplicate letters).
function makeRackTile(letter, index) {
  var $img = $('<img class="tile rack-tile" />')
    .attr("src", tileImageSrc(letter))
    .attr("alt", letter === "_" ? "blank tile" : letter + " tile")
    .data("rackIndex", index)
    .data("letter", letter);

  $img.draggable({
    revert: "invalid", // a tile dropped anywhere illegal springs back here
    revertDuration: 200,
    zIndex: 1000,
    cursor: "grabbing",
    scroll: false,
    start: function () {
      setMessage("", "");
    },
  });

  return $img;
}

// what happens when a tile is dropped on a legal square
function handleDrop(ui, row, col) {
  var rackIndex = $(ui.draggable).data("rackIndex");
  var letter = $(ui.draggable).data("letter");

  if (letter === "_") {
    // a blank can be any letter, so ask which one before placing it
    promptForBlank(function (chosen) {
      if (chosen) {
        placeTileOnBoard(rackIndex, row, col, chosen);
      } else {
        renderRack(); // cancelled -- redraw so the dragged tile sits back down
      }
    });
  } else {
    // let jQuery UI finish its drop before we rebuild the rack underneath it
    window.setTimeout(function () {
      placeTileOnBoard(rackIndex, row, col, null);
    }, 0);
  }
}

// move one rack tile onto a board square and fix it there for the round
function placeTileOnBoard(rackIndex, row, col, assignedLetter) {
  // the rack can be redrawn between drop and here, so check the slot is still real
  if (rackIndex < 0 || rackIndex >= handTiles.length) {
    renderRack();
    return;
  }

  var letter = handTiles[rackIndex];
  var isBlank = letter === "_";
  var shown = isBlank ? assignedLetter : letter; // the letter this tile counts as
  var value = ScrabbleTiles[letter]["value"]; // blanks are worth 0
  var premium = layoutGrid[row][col];

  // drop the tile image into the square, a blank also gets its chosen letter on top
  var $sq = $("#" + squareId(row, col)).addClass("square-filled");
  $sq.append(
    $('<img class="tile board-tile" />')
      .attr("src", tileImageSrc(letter))
      .attr("alt", shown + " tile"),
  );
  if (isBlank) {
    $sq.append('<span class="blank-letter">' + shown + "</span>");
  }

  placedTiles.push({
    row: row,
    col: col,
    letter: letter,
    isBlank: isBlank,
    letterShown: shown,
    value: value,
    premium: premium,
  });
  boardState[squareId(row, col)] = true;

  handTiles.splice(rackIndex, 1);
  renderRack();
  updateWordAndScore();
  refreshControls();
  setMessage("", "");
}

// is dropping a tile on this square a legal move right now?
function isLegalSquare(row, col) {
  if (isOccupied(row, col)) {
    return false;
  }
  if (placedTiles.length === 0) {
    return true; // the first tile can go anywhere
  }
  // after the first tile, only the square just left or right of the word is
  // legal (no gaps allowed)
  var cols = placedCols();
  return (
    col === Math.min.apply(null, cols) - 1 ||
    col === Math.max.apply(null, cols) + 1
  );
}

// send everything on the board back to the rack (un-played tiles)
function recallTiles() {
  for (var i = 0; i < placedTiles.length; i++) {
    handTiles.push(placedTiles[i].letter);
  }
  clearBoard();
  renderRack();
  updateWordAndScore();
  refreshControls();
  setMessage("Tiles returned to your rack.", "info");
}

// take every placed tile off the board (used by recall, submit, and new game)
function clearBoard() {
  for (var i = 0; i < placedTiles.length; i++) {
    $("#" + squareId(placedTiles[i].row, placedTiles[i].col))
      .removeClass("square-filled")
      .find(".board-tile, .blank-letter")
      .remove();
  }
  placedTiles = [];
  boardState = {};
}

// read the tiles on the board left-to-right and add up the score
function computeCurrentWord() {
  var order = placedInReadingOrder();
  var word = "";
  var letterSum = 0;
  var wordMult = 1;

  for (var i = 0; i < order.length; i++) {
    var t = order[i];
    word += t.letterShown;

    // a double-letter square doubles just the tile sitting on it
    var letterMult = 1;
    if (t.premium === "DL") {
      letterMult = 2;
    }
    letterSum += t.value * letterMult;

    // a double-word square doubles the whole word
    if (t.premium === "DW") {
      wordMult *= 2;
    }
  }

  return {
    word: word,
    score: letterSum * wordMult,
    letterSum: letterSum,
    wordMult: wordMult,
  };
}

// the placed tiles in the order they read as a word (left to right)
function placedInReadingOrder() {
  var order = placedTiles.slice();
  order.sort(function (a, b) {
    return a.col - b.col;
  });
  return order;
}

// refresh the "current word" and its score as the user plays
function updateWordAndScore() {
  var result = computeCurrentWord();
  if (result.word === "") {
    $("#currentWord").text("—");
    $("#currentScore").text("0");
  } else {
    // space the letters out so the word is easy to read
    $("#currentWord").text(result.word.split("").join(" "));
    $("#currentScore").text(result.score);
  }
}

// bank the word on the board, clear it, and top the rack back up to 7
function submitWord() {
  if (placedTiles.length === 0) {
    setMessage("Place at least one tile on the board first.", "warn");
    return;
  }

  var result = computeCurrentWord();

  // no repeats: a word can only be scored once per game (recall and try another)
  if (playedWords.indexOf(result.word) !== -1) {
    setMessage(
      'You already played "' +
        result.word +
        '". Recall your tiles and try a different word.',
      "warn",
    );
    return;
  }
  playedWords.push(result.word);

  totalScore += result.score;
  wordsPlayed += 1;

  addHistoryRow(result.word, result.score);

  // the tiles go back to the rack: submitting clears the board but the deck
  // stays the same (only New Game changes it).
  for (var i = 0; i < placedTiles.length; i++) {
    handTiles.push(placedTiles[i].letter);
  }
  clearBoard();

  renderRack();
  updateWordAndScore();
  updateScoreboard();
  refreshControls();
  setMessage(
    "Scored " +
      result.score +
      " point" +
      (result.score === 1 ? "" : "s") +
      ' for "' +
      result.word +
      '". Your tiles are back on the rack.',
    "info",
  );
}

// "I'm stuck" button: put the whole hand back in the bag and deal a fresh seven.
function redealHand() {
  for (var i = 0; i < placedTiles.length; i++) {
    handTiles.push(placedTiles[i].letter);
  }
  clearBoard();

  for (var j = 0; j < handTiles.length; j++) {
    returnLetterToBag(handTiles[j]);
  }
  handTiles = drawTiles(HAND_SIZE);

  renderRack();
  updateWordAndScore();
  refreshControls();
  setMessage("Dealt you a fresh set of tiles.", "info");
}

// start over: refill the bag, clear the score and history, deal a new hand
function newGame() {
  initBag();
  totalScore = 0;
  wordsPlayed = 0;
  playedWords = [];
  $("#historyList").empty();

  clearBoard();
  handTiles = drawTiles(HAND_SIZE);

  renderRack();
  updateWordAndScore();
  updateScoreboard();
  refreshControls();
  setMessage(
    "New game! Drag tiles to the board to spell a word, then press Submit Word.",
    "info",
  );
}

// fill the bag from the provided ScrabbleTiles distribution
function initBag() {
  bag = {};
  bagCount = 0;
  for (var letter in ScrabbleTiles) {
    bag[letter] = ScrabbleTiles[letter]["original-distribution"];
    bagCount += ScrabbleTiles[letter]["original-distribution"];
  }
}

// draw up to n tiles, stopping early if the bag runs dry
function drawTiles(n) {
  var drawn = [];
  for (var i = 0; i < n; i++) {
    var letter = drawOneTile();
    if (letter === null) {
      break;
    }
    drawn.push(letter);
  }
  return drawn;
}

// pull one random tile, weighted by the counts left (so E is far likelier than Q)
function drawOneTile() {
  if (bagCount <= 0) {
    return null;
  }
  var pick = Math.floor(Math.random() * bagCount); // 0 .. bagCount-1
  for (var letter in bag) {
    if (bag[letter] > 0) {
      if (pick < bag[letter]) {
        bag[letter] -= 1;
        bagCount -= 1;
        return letter;
      }
      pick -= bag[letter];
    }
  }
  return null; // should never get here, but be safe
}

// put a tile back (used when exchanging the whole hand)
function returnLetterToBag(letter) {
  bag[letter] += 1;
  bagCount += 1;
}

// update the score, words-played, and hand counts on the scoreboard
function updateScoreboard() {
  $("#totalScore").text(totalScore);
  $("#wordsPlayed").text(wordsPlayed);
  $("#handCount").text(handTiles.length);
}

// add a played word and its score to the history list (newest first)
function addHistoryRow(word, score) {
  var $li = $("<li></li>")
    .append('<span class="hist-word">' + word + "</span>")
    .append('<span class="hist-score">' + score + " pts</span>");

  $("#historyList").prepend($li);
}

// enable/disable the buttons that only make sense once tiles are on the board
function refreshControls() {
  var hasTiles = placedTiles.length > 0;
  $("#submitBtn").prop("disabled", !hasTiles);
  $("#recallBtn").prop("disabled", !hasTiles);
}

// one status line for feedback ("Scored 18 points", "Tiles returned", ...)
function setMessage(text, type) {
  $("#message")
    .text(text)
    .attr("class", "message " + (type || ""));
}

// build the blank-tile dialog once, the first time a blank is played
function ensureBlankDialog() {
  if ($("#blankDialog").length) {
    return;
  }

  $("body").append(
    '<div id="blankDialog" title="Blank tile">' +
      "<p>A blank can stand for any letter. Type the letter you want it to be " +
      "(it is still worth 0 points):</p>" +
      '<input type="text" id="blankLetter" maxlength="1" autocomplete="off" />' +
      '<p id="blankHint" class="hint">Enter a single letter A&ndash;Z.</p>' +
      "</div>",
  );

  $("#blankDialog").dialog({
    autoOpen: false,
    modal: true,
    width: 340,
    buttons: {
      "Use this letter": function () {
        var L = $.trim($("#blankLetter").val()).toUpperCase();
        if (!/^[A-Z]$/.test(L)) {
          $("#blankHint")
            .addClass("error-hint")
            .text("Please type one letter from A to Z.");
          return;
        }
        $(this).dialog("close");
        if (blankCallback) {
          blankCallback(L);
        }
      },
      Cancel: function () {
        $(this).dialog("close");
        if (blankCallback) {
          blankCallback(null);
        }
      },
    },
  });

  // let Enter act as the "Use this letter" button
  $("#blankLetter").on("keyup", function (e) {
    if (e.which === 13) {
      $("#blankDialog")
        .dialog("widget")
        .find(".ui-dialog-buttonpane button:first")
        .trigger("click");
    }
  });
}

// ask which letter a dropped blank should be, then run the callback
function promptForBlank(callback) {
  ensureBlankDialog();
  blankCallback = callback;
  $("#blankLetter").val("");
  $("#blankHint")
    .removeClass("error-hint")
    .html("Enter a single letter A&ndash;Z.");
  $("#blankDialog").dialog("open");
  $("#blankLetter").trigger("focus");
}

// small helpers

function isOccupied(row, col) {
  return boardState[squareId(row, col)] === true;
}

// the column numbers of the tiles currently on the board
function placedCols() {
  var cols = [];
  for (var i = 0; i < placedTiles.length; i++) {
    cols.push(placedTiles[i].col);
  }
  return cols;
}

function squareId(row, col) {
  return "sq-" + row + "-" + col;
}

// the image file for a letter ("_" is the blank tile)
function tileImageSrc(letter) {
  if (letter === "_") {
    return TILE_PATH + "Scrabble_Tile_Blank.jpg";
  }
  return TILE_PATH + "Scrabble_Tile_" + letter + ".jpg";
}

// the square image, sliced from the provided one-line board (plain, DL, or DW)
function squareImageSrc(code) {
  var dir = SQUARE_PATH + "oneline/";
  if (code === "DL") {
    return dir + "dl.png";
  }
  if (code === "DW") {
    return dir + "dw.png";
  }
  return dir + "plain.png";
}

// alt text describing a board square (for screen readers)
function squareAlt(code) {
  if (code === "DL") {
    return "double letter score square";
  }
  if (code === "DW") {
    return "double word score square";
  }
  return "plain square";
}
