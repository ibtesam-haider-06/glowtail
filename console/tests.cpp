// Checks the game rules. Build with the game files except main.cpp.

#include <cstdio>

#include "config.h"
#include "game.h"

namespace {

int failures = 0;

void check(bool ok, const char* what) {
    std::printf("%s  %s\n", ok ? "PASS" : "FAIL", what);
    if (!ok) ++failures;
}

// Put the firefly somewhere it will not be eaten by accident.
void parkFirefly(Game& game) {
    game.firefly().place({1, 1});
}

}  // namespace

int main() {
    {
        Game game(1);
        check(game.step() == StepResult::Waiting, "stands still until a key is pressed");
        check(game.worm().head() == Point{WIDTH / 2, HEIGHT / 2}, "starts in the centre");
    }
    {
        Game game(1);
        game.firefly().place({WIDTH / 2 + 1, HEIGHT / 2});
        game.turn(1, 0);
        check(game.step() == StepResult::Ate, "eats a firefly in its path");
        check(game.score() == FIREFLY_POINTS, "scores for a firefly");
        check(!game.worm().occupies(game.firefly().position()), "new firefly is not on the body");
        parkFirefly(game);
        game.step();
        check(game.worm().length() == 2, "grows after eating");
        game.turn(-1, 0);
        game.step();
        check(game.worm().head() == Point{WIDTH / 2 + 3, HEIGHT / 2}, "cannot reverse into itself");
    }
    {
        Game game(1);
        parkFirefly(game);
        game.turn(1, 0);
        StepResult result = StepResult::Moved;
        for (int i = 0; i < WIDTH && result != StepResult::Crashed; ++i) result = game.step();
        check(result == StepResult::Crashed, "solid wall ends the game");
        check(game.worm().head().x == WIDTH - 2, "stops on the last free cell before the wall");
    }
    {
        Game game(1);
        game.setWrap(true);
        parkFirefly(game);
        game.turn(1, 0);
        for (int i = 0; i < WIDTH - 2; ++i) game.step();
        check(game.worm().head() == Point{WIDTH / 2, HEIGHT / 2}, "teleport walls wrap around");
    }
    {
        Game game(1);
        // Grow to five segments, then turn in a tight square into the body.
        for (int i = 1; i <= 4; ++i) {
            game.firefly().place({WIDTH / 2 + i, HEIGHT / 2});
            game.turn(1, 0);
            game.step();
        }
        parkFirefly(game);
        game.step();
        check(game.worm().length() == 5, "length matches fireflies eaten");
        game.turn(0, 1);
        game.step();
        game.turn(-1, 0);
        game.step();
        game.turn(0, -1);
        check(game.step() == StepResult::Crashed, "biting your own body ends the game");
    }
    {
        Game game(7);
        bool inside = true;
        for (int i = 0; i < 5000; ++i) {
            game.firefly().spawn(game.worm());
            const Point p = game.firefly().position();
            if (p.x < 1 || p.x > WIDTH - 2 || p.y < 1 || p.y > HEIGHT - 2) inside = false;
        }
        check(inside, "fireflies never appear on or beyond a wall");
        game.restart();
        check(game.score() == 0 && game.worm().length() == 1, "restart resets score and length");
    }

    std::printf("\n%s\n", failures == 0 ? "All tests passed." : "Some tests FAILED.");
    return failures;
}
