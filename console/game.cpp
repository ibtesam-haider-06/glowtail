#include "game.h"

#include <algorithm>

#include "config.h"

Point Game::centre() {
    return {WIDTH / 2, HEIGHT / 2};
}

Game::Game() : worm_(centre()), firefly_(), score_(0), wrap_(false), moving_(false) {
    restart();
}

Game::Game(unsigned seed)
    : worm_(centre()), firefly_(seed), score_(0), wrap_(false), moving_(false) {
    restart();
}

void Game::restart() {
    worm_.reset(centre());
    score_ = 0;
    moving_ = false;
    firefly_.spawn(worm_);
}

void Game::turn(int dx, int dy) {
    worm_.turn(dx, dy);
    moving_ = true;
}

StepResult Game::step() {
    if (!moving_) return StepResult::Waiting;

    Point next = worm_.nextHead();

    const bool hitWall =
        next.x <= 0 || next.x >= WIDTH - 1 || next.y <= 0 || next.y >= HEIGHT - 1;
    if (hitWall) {
        if (!wrap_) return StepResult::Crashed;
        if (next.x <= 0) next.x = WIDTH - 2;
        if (next.x >= WIDTH - 1) next.x = 1;
        if (next.y <= 0) next.y = HEIGHT - 2;
        if (next.y >= HEIGHT - 1) next.y = 1;
    }

    if (worm_.wouldBite(next)) return StepResult::Crashed;

    worm_.moveTo(next);

    if (worm_.head() == firefly_.position()) {
        score_ += FIREFLY_POINTS;
        worm_.grow();
        if (!firefly_.spawn(worm_)) return StepResult::Won;
        return StepResult::Ate;
    }
    return StepResult::Moved;
}

void Game::setWrap(bool wrap) {
    wrap_ = wrap;
}

bool Game::wrap() const {
    return wrap_;
}

int Game::score() const {
    return score_;
}

int Game::delayMs() const {
    const int level = score_ / (FIREFLY_POINTS * 5);
    return std::max(MIN_DELAY, START_DELAY - level * DELAY_STEP);
}

const Glowworm& Game::worm() const {
    return worm_;
}

Firefly& Game::firefly() {
    return firefly_;
}
