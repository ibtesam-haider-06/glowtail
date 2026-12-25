// Glowtail: a console game for Windows.
// Guide the glowworm, catch fireflies, grow your light, don't crash.

#include <conio.h>
#include <windows.h>

#include <fstream>
#include <string>

#include "config.h"
#include "game.h"

#ifndef ENABLE_VIRTUAL_TERMINAL_PROCESSING
#define ENABLE_VIRTUAL_TERMINAL_PROCESSING 0x0004
#endif

namespace {

const char* const HIGH_SCORE_FILE = "glowtail_highscore.txt";

bool useColour = false;

const char* colour(const char* code) {
    return useColour ? code : "";
}

int loadHighScore() {
    std::ifstream in(HIGH_SCORE_FILE);
    int best = 0;
    in >> best;
    return best;
}

void saveHighScore(int best) {
    std::ofstream out(HIGH_SCORE_FILE);
    out << best;
}

// Move the cursor home instead of clearing the screen, so nothing flickers.
void cursorHome() {
    SetConsoleCursorPosition(GetStdHandle(STD_OUTPUT_HANDLE), COORD{0, 0});
}

void draw(Game& game, int best, const std::string& message) {
    // Build the whole frame first, then write it in one go.
    std::string frame;
    const Point food = game.firefly().position();
    const Point head = game.worm().head();

    for (int y = 0; y < HEIGHT; ++y) {
        for (int x = 0; x < WIDTH; ++x) {
            const Point cell{x, y};
            if (x == 0 || y == 0 || x == WIDTH - 1 || y == HEIGHT - 1) {
                frame += colour("\x1b[90m");
                frame += game.wrap() ? ':' : '#';
            } else if (cell == head) {
                frame += colour("\x1b[97m");
                frame += '@';
            } else if (game.worm().occupies(cell)) {
                frame += colour("\x1b[92m");
                frame += 'o';
            } else if (cell == food) {
                frame += colour("\x1b[93m");
                frame += '*';
            } else {
                frame += ' ';
            }
        }
        frame += colour("\x1b[0m");
        frame += '\n';
    }

    // Pad the text lines so old, longer text is wiped out.
    auto line = [&frame](std::string text) {
        text.resize(WIDTH + 14, ' ');
        frame += text + '\n';
    };
    line(" Score: " + std::to_string(game.score()) +
         "   Best: " + std::to_string(best) +
         "   Length: " + std::to_string(game.worm().length()));
    line(std::string(" Walls: ") + (game.wrap() ? "teleport (T)" : "solid (T)"));
    line(" WASD/Arrows move  P pause  R restart  Q quit");
    line(" " + message);

    cursorHome();
    DWORD written = 0;
    WriteConsoleA(GetStdHandle(STD_OUTPUT_HANDLE), frame.c_str(),
                  static_cast<DWORD>(frame.size()), &written, nullptr);
}

void setUpConsole() {
    HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
    DWORD mode = 0;
    if (GetConsoleMode(out, &mode)) {
        useColour = SetConsoleMode(out, mode | ENABLE_VIRTUAL_TERMINAL_PROCESSING) != 0;
    }
    CONSOLE_CURSOR_INFO cursor{1, FALSE};
    SetConsoleCursorInfo(out, &cursor);
    SetConsoleTitleA("Glowtail");
    system("cls");
}

}  // namespace

int main() {
    setUpConsole();

    Game game;
    int best = loadHighScore();
    bool paused = false;
    bool over = false;
    std::string message = "Press a direction to start.";

    for (;;) {
        while (_kbhit()) {
            int key = _getch();
            if (key == 0 || key == 224) {  // arrow keys send two codes
                switch (_getch()) {
                    case 72: key = 'w'; break;
                    case 80: key = 's'; break;
                    case 75: key = 'a'; break;
                    case 77: key = 'd'; break;
                    default: key = 0; break;
                }
            }

            int dx = 0, dy = 0;
            switch (key) {
                case 'w': case 'W': dy = -1; break;
                case 's': case 'S': dy = 1; break;
                case 'a': case 'A': dx = -1; break;
                case 'd': case 'D': dx = 1; break;
                case 'p': case 'P':
                    if (!over) {
                        paused = !paused;
                        message = paused ? "Paused. Press P to carry on." : "";
                    }
                    break;
                case 't': case 'T':
                    game.setWrap(!game.wrap());
                    break;
                case 'r': case 'R':
                    game.restart();
                    paused = false;
                    over = false;
                    message = "Press a direction to start.";
                    break;
                case 'q': case 'Q':
                    system("cls");
                    return 0;
            }
            if ((dx != 0 || dy != 0) && !paused && !over) {
                game.turn(dx, dy);
                message = "";
            }
        }

        if (!paused && !over) {
            const StepResult result = game.step();
            if (game.score() > best) {
                best = game.score();
                saveHighScore(best);
            }
            if (result == StepResult::Crashed) {
                over = true;
                message = "GAME OVER! Score " + std::to_string(game.score()) +
                          ".  R = again, Q = quit";
            } else if (result == StepResult::Won) {
                over = true;
                message = "You filled the whole garden! R = again";
            }
        }

        draw(game, best, message);
        Sleep(game.delayMs());
    }
}
