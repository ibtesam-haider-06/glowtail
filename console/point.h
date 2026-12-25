#pragma once

// A cell on the board. x grows to the right, y grows downwards,
// and (0, 0) is the top-left wall corner.
struct Point {
    int x;
    int y;
};

inline bool operator==(const Point& a, const Point& b) {
    return a.x == b.x && a.y == b.y;
}

inline bool operator!=(const Point& a, const Point& b) {
    return !(a == b);
}
