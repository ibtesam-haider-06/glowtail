#include "firefly.h"

#include <chrono>
#include <vector>

#include "config.h"

// The clock is mixed in because std::random_device gives the same numbers
// on every run with some older MinGW compilers.
Firefly::Firefly()
    : Firefly(static_cast<unsigned>(
          std::chrono::high_resolution_clock::now().time_since_epoch().count())) {}

Firefly::Firefly(unsigned seed) : random_(seed), pos_{1, 1} {}

bool Firefly::spawn(const Glowworm& worm) {
    // Only the cells strictly inside the walls: 1..WIDTH-2 and 1..HEIGHT-2.
    std::vector<Point> freeCells;
    for (int y = 1; y <= HEIGHT - 2; ++y) {
        for (int x = 1; x <= WIDTH - 2; ++x) {
            if (!worm.occupies({x, y})) freeCells.push_back({x, y});
        }
    }
    if (freeCells.empty()) return false;

    std::uniform_int_distribution<size_t> pick(0, freeCells.size() - 1);
    pos_ = freeCells[pick(random_)];
    return true;
}

Point Firefly::position() const {
    return pos_;
}

void Firefly::place(Point cell) {
    pos_ = cell;
}
