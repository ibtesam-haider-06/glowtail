#pragma once

#include <random>

#include "glowworm.h"
#include "point.h"

// The food. It always appears on a free cell inside the walls.
class Firefly {
public:
    Firefly();                        // seeded differently on every run
    explicit Firefly(unsigned seed);  // fixed seed, used by the tests

    // Pick a new place. Returns false if the board is completely full.
    bool spawn(const Glowworm& worm);

    Point position() const;
    void place(Point cell);

private:
    std::mt19937 random_;
    Point pos_;
};
