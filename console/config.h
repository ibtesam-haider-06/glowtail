#pragma once

// Size of the board in characters, walls included.
#define WIDTH 50
#define HEIGHT 25

// One firefly is worth this many points.
#define FIREFLY_POINTS 10

// Milliseconds between steps: start value, how much faster after every
// five fireflies, and the fastest it can get.
#define START_DELAY 130
#define DELAY_STEP 8
#define MIN_DELAY 60
