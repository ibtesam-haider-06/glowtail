// Glowtail: the macOS version of the main file.
// The rules (game, glowworm, firefly) are the same as on Windows. Only the
// screen and keyboard code differs.

#include <sys/ioctl.h>
#include <termios.h>
#include <unistd.h>

#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>

#include "config.h"
#include "game.h"

namespace {

const char* const HIGH_SCORE_FILE = "glowtail_highscore.txt";

// Rows and columns the board and the text under it need.
const int NEEDED_ROWS = HEIGHT + 5;
const int NEEDED_COLS = WIDTH + 16;

termios originalTerminal;
volatile std::sig_atomic_t stopRequested = 0;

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

void print(const std::string& text) {
    std::fputs(text.c_str(), stdout);
    std::fflush(stdout);
}

void onSignal(int) {
    stopRequested = 1;
}

// Give the terminal back the way it was.
void restoreTerminal() {
    tcsetattr(STDIN_FILENO, TCSANOW, &originalTerminal);
    print("\x1b[0m\x1b[?25h\x1b[2J\x1b[H");
}

// Keys arrive one at a time, are not shown, and reading never waits.
void setUpTerminal() {
    tcgetattr(STDIN_FILENO, &originalTerminal);
    termios raw = originalTerminal;
    raw.c_lflag &= ~(ICANON | ECHO);
    raw.c_cc[VMIN] = 0;
    raw.c_cc[VTIME] = 0;
    tcsetattr(STDIN_FILENO, TCSANOW, &raw);
    std::atexit(restoreTerminal);
    std::signal(SIGINT, onSignal);
    std::signal(SIGTERM, onSignal);

    // Title, ask for a big enough window, hide the cursor, clear the screen.
    print("\x1b]0;Glowtail\x07");
    print("\x1b[8;" + std::to_string(NEEDED_ROWS) + ";" + std::to_string(NEEDED_COLS) + "t");
    print("\x1b[?25l\x1b[2J\x1b[H");
}

bool windowIsBigEnough() {
    winsize size{};
    if (ioctl(STDOUT_FILENO, TIOCGWINSZ, &size) != 0 || size.ws_row == 0) return true;
    return size.ws_row >= NEEDED_ROWS && size.ws_col >= NEEDED_COLS;
}

// Everything typed since the last step. Arrow keys become w, s, a, d.
std::string readKeys() {
    std::string typed;
    char buffer[64];
    ssize_t count;
    while ((count = read(STDIN_FILENO, buffer, sizeof buffer)) > 0) {
        typed.append(buffer, static_cast<size_t>(count));
    }

    std::string keys;
    for (size_t i = 0; i < typed.size(); ++i) {
        const bool arrow = typed[i] == '\x1b' && i + 2 < typed.size() &&
                           (typed[i + 1] == '[' || typed[i + 1] == 'O');
        if (!arrow) {
            keys += typed[i];
            continue;
        }
        switch (typed[i + 2]) {
            case 'A': keys += 'w'; break;
            case 'B': keys += 's'; break;
            case 'C': keys += 'd'; break;
            case 'D': keys += 'a'; break;
        }
        i += 2;
    }
    return keys;
}

void draw(Game& game, int best, const std::string& message) {
    // Build the whole frame first, then write it in one go.
    std::string frame = "\x1b[H";  // cursor to the top-left
    const Point food = game.firefly().position();
    const Point head = game.worm().head();

    for (int y = 0; y < HEIGHT; ++y) {
        for (int x = 0; x < WIDTH; ++x) {
            const Point cell{x, y};
            if (x == 0 || y == 0 || x == WIDTH - 1 || y == HEIGHT - 1) {
                frame += "\x1b[90m";
                frame += game.wrap() ? ':' : '#';
            } else if (cell == head) {
                frame += "\x1b[97m";
                frame += '@';
            } else if (game.worm().occupies(cell)) {
                frame += "\x1b[92m";
                frame += 'o';
            } else if (cell == food) {
                frame += "\x1b[93m";
                frame += '*';
            } else {
                frame += ' ';
            }
        }
        frame += "\x1b[0m\n";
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

    print(frame);
}

}  // namespace

int main() {
    setUpTerminal();

    Game game;
    int best = loadHighScore();
    bool paused = false;
    bool over = false;
    bool tooSmall = false;
    std::string message = "Press a direction to start.";

    while (!stopRequested) {
        const std::string keys = readKeys();

        if (!windowIsBigEnough()) {
            if (keys.find_first_of("qQ") != std::string::npos) break;
            print("\x1b[2J\x1b[HMake this window bigger, or press Cmd and - (Q quits).");
            tooSmall = true;
            usleep(200 * 1000);
            continue;
        }
        if (tooSmall) {
            print("\x1b[2J");
            tooSmall = false;
        }

        for (char key : keys) {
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
        usleep(static_cast<useconds_t>(game.delayMs()) * 1000);
    }
    return 0;
}
