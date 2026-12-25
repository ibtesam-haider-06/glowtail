#pragma once

#include <deque>

#include "point.h"

// The player: a head followed by glowing body segments.
class Glowworm {
public:
    explicit Glowworm(Point start);

    void reset(Point start);

    // Ask for a new direction. Turning straight back is ignored.
    // Up to two turns are remembered, so fast key presses are not lost.
    void turn(int dx, int dy);

    // Where the head will be after the next step.
    Point nextHead() const;

    // Would a step onto `cell` hit the body? The last segment is skipped
    // when it is about to move out of the way.
    bool wouldBite(Point cell) const;

    // Take one step. `newHead` is nextHead(), possibly wrapped around.
    void moveTo(Point newHead);

    // Grow by one segment on the next step.
    void grow();

    bool occupies(Point cell) const;
    Point head() const;
    int length() const;
    const std::deque<Point>& body() const;

private:
    void applyQueuedTurn();

    std::deque<Point> body_;   // front = head
    Point dir_;                // direction of travel
    std::deque<Point> turns_;  // queued directions
    int pendingGrowth_;
};
