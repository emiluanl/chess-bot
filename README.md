# Chess Bot

A chess game for the browser: seven bot rivals, mate puzzles, lessons and game review.
Plain HTML, CSS and JavaScript. No libraries, no installation, no internet connection needed.

**[Play it now](https://emiluanl.github.io/chess-bot/)**

![Start screen with the seven rivals](docs/home.png)

![A game against the bot](docs/game.png)

## What it does

- **Seven rivals**, from Easy to Hard, each with a face, a name and a way of playing.
- **It explains itself.** If a move is not possible, it says why ("Your bishop protects your
  king from the rook on e8"). It also tells you what the bot has just done.
- **Hints in two steps**: first which piece to move, then where to.
- **Mistake review** after each game: up to three moves that cost you the most, and what was better.
- **Optional warning** before you give a piece away.
- **40 mate puzzles** (in 1, 2 and 3 moves) and **10 lessons** for beginners.
- **Two players** on the same device, with or without a clock.
- **Progress**: medals, a win ladder, saved games and a chart of who was ahead.
- Opening names, four themes, two piece sets, sound, and full keyboard control.

## Play on your computer

Download the project and double-click `index.html`. That is all.

To move, click a piece and then a square, or drag it. With the keyboard, reach the board with
Tab, move with the arrow keys and choose with Enter.

## Privacy

Everything stays in your browser (`localStorage`): your games, your medals and your settings.
The page makes no network requests, and has no accounts, no ads and no tracking.

## Levels

| Level      | How it plays                                      | Time per move         |
|------------|---------------------------------------------------|-----------------------|
| Easy       | Looks at very little and gets distracted.         | Under 1 second        |
| Novice     | Looks after its pieces.                           | Under half a second   |
| Apprentice | Watches your replies.                             | Under half a second   |
| Amateur    | Gives away very little.                           | Under half a second   |
| Medium     | Calculates up to two moves for each side.         | About half a second   |
| Advanced   | Calculates exchanges.                             | About 1 second        |
| Hard       | Everything it knows.                              | Up to about 2 seconds |

## How it is built

| File | What is inside |
|------|----------------|
| `engine.js` | The rules of chess and the bot. It runs in a Web Worker, so the page never freezes |
| `game.js` | The board, the buttons, saving, puzzles, two players and review |
| `puzzles.js`, `lessons.js`, `openings.js`, `rivals.js` | The content |
| `learn.js`, `progress.js`, `curve.js`, `archive.js` | Lessons, medals, chart and game history |
| `clock.js`, `sounds.js` | Clock and sounds (generated in the browser, no audio files) |
| `styles.css`, `screens.css` | The look |
| `tests/test.js` | Automatic checks |

The engine checks its own move generator by counting positions and comparing them with known
results, plus castling, en passant, promotion, draws and notation.

## Run the tests

You only need [Node.js](https://nodejs.org). There is nothing to install.

```
node tests/test.js
```

It takes a few seconds and runs 43 checks.

## About

A personal, non-profit project. The idea, the decisions and the testing are mine; the code was
written with the help of AI. The game was first made in Spanish and then translated to English.

## License

[MIT](LICENSE). Use it, change it and share it.
