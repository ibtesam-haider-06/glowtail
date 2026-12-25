#pragma once

#include "firefly.h"
#include "glowworm.h"

enum class StepResult { Waiting, Moved, Ate, Crashed, Won };

// The rules, with no screen or keyboard code, so they can be tested.
class Game {
public:
    Game();
    explicit Game(unsigned seed);

    void restart();
    void turn(int dx, int dy);
    StepResult step();

    void setWrap(bool wrap);  // true = walls teleport you to the other side
    bool wrap() const;

    int score() const;
    int delayMs() const;      // time between steps at the current score
    const Glowworm& worm() const;
    Firefly& firefly();

private:
    static Point centre();

    Glowworm worm_;
    Firefly firefly_;
    int score_;
    bool wrap_;
    bool moving_;
};
