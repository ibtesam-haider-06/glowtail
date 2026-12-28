# Glowtail Snake Game

| Name | Enrollment |
|---|---|
| Ibtesam Haider Cheema | 02-136232-020 |

BS Artificial Intelligence, Bahria University Karachi Campus · **[Project report (PDF)](<Glowtail Snake Game - Ibtesam Haider Cheema - 02-136232-020.pdf>)**

Guide a glowworm through a night garden. Catch fireflies, grow longer, and
don't crash into the walls or yourself.

It follows the steps of a classic "snake game in C++" tutorial, written from
scratch with its own name, look, code and music.

**Play it online:** https://snake-game-by-ibtesam-haider.vercel.app

## What is in this folder

| Folder     | What it is                                                  |
|------------|-------------------------------------------------------------|
| `console/` | C++ game for the Windows terminal                           |
| `console-mac/` | Mac terminal version (own `main_mac.cpp`, shares the rules in `console/`) |
| `web/`     | Browser version (plain HTML, CSS and JavaScript)            |
| `tests/`   | Rule tests for the browser version                          |

## Run the C++ version (Windows)

Run `console/build.bat` to build `glowtail.exe`, then double-click it. It needs `g++` (MinGW-w64) or Visual Studio's `cl`. With
Code::Blocks or Dev-C++, add all the `.cpp` files except `tests.cpp` to a
console project.

| Key              | Action                         |
|------------------|--------------------------------|
| `W A S D`/arrows | Move                           |
| `P`              | Pause                          |
| `T`              | Solid walls or teleport walls  |
| `R`              | Restart                        |
| `Q`              | Quit                           |

The best score is saved in `glowtail_highscore.txt`.

To run the C++ tests:

    g++ -std=c++17 tests.cpp game.cpp glowworm.cpp firefly.cpp -o tests.exe

## Run the browser version

Double-click `web/index.html`. No installing and no internet needed.

To test the rules: `node tests/core.test.js`

## How the code works

| Idea          | C++                        | Browser                  |
|---------------|----------------------------|--------------------------|
| Board size    | `config.h` (50 × 25)       | `SIZES` in `game.js`     |
| A cell        | `Point` in `point.h`       | `{x, y}`                 |
| The player    | `Glowworm` class           | `worm` array, head first |
| The food      | `Firefly` class            | `food`                   |
| One game step | `Game::step()`             | `game.step()`            |
| Drawing       | `draw()` in `main.cpp`     | `draw()` in `game.js`    |

Each step: work out where the head goes next, check walls and body, add the new
head, and remove the tail unless the worm is still growing.

## Features

Both versions: 50 × 25 board, walls, movement with WASD or arrows, random food,
growing body, self and wall collision, score, saved best score, pause, restart,
teleport walls, and speeding up as you go.

Browser only: four garden layouts, a golden moth bonus, three speeds, a smaller
board for phones, swipe and on-screen pad, sound and music.

## Deploying

The `web/` folder is a static site. From inside it:

    npx vercel deploy --prod

## Author

[Ibtesam Haider Cheema](https://github.com/ibtesam-haider-06)
