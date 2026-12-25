#include "glowworm.h"

Glowworm::Glowworm(Point start) {
    reset(start);
}

void Glowworm::reset(Point start) {
    body_.clear();
    body_.push_front(start);
    dir_ = {0, 0};  // stands still until the first key
    turns_.clear();
    pendingGrowth_ = 0;
}

void Glowworm::turn(int dx, int dy) {
    if (turns_.size() >= 2) return;

    const Point last = turns_.empty() ? dir_ : turns_.back();
    const bool same = (last.x == dx && last.y == dy);
    const bool reverse = (last.x == -dx && last.y == -dy);

    // A lone head may turn any way; a longer worm cannot fold back on itself.
    if (same || (reverse && length() + pendingGrowth_ > 1)) return;

    turns_.push_back({dx, dy});
}

void Glowworm::applyQueuedTurn() {
    if (turns_.empty()) return;
    dir_ = turns_.front();
    turns_.pop_front();
}

Point Glowworm::nextHead() const {
    const Point d = turns_.empty() ? dir_ : turns_.front();
    return {body_.front().x + d.x, body_.front().y + d.y};
}

bool Glowworm::wouldBite(Point cell) const {
    const Point d = turns_.empty() ? dir_ : turns_.front();
    if (d.x == 0 && d.y == 0) return false;  // not moving yet

    const size_t skipTail = pendingGrowth_ > 0 ? 0 : 1;
    for (size_t i = 0; i + skipTail < body_.size(); ++i) {
        if (body_[i] == cell) return true;
    }
    return false;
}

void Glowworm::moveTo(Point newHead) {
    applyQueuedTurn();
    if (dir_.x == 0 && dir_.y == 0) return;

    body_.push_front(newHead);
    if (pendingGrowth_ > 0) {
        --pendingGrowth_;
    } else {
        body_.pop_back();
    }
}

void Glowworm::grow() {
    ++pendingGrowth_;
}

bool Glowworm::occupies(Point cell) const {
    for (const Point& part : body_) {
        if (part == cell) return true;
    }
    return false;
}

Point Glowworm::head() const {
    return body_.front();
}

int Glowworm::length() const {
    return static_cast<int>(body_.size());
}

const std::deque<Point>& Glowworm::body() const {
    return body_;
}
