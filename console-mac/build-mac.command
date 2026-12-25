#!/bin/bash
# Compiles the game on this Mac and starts it.
cd "$(dirname "$0")" || exit 1
if ! xcode-select -p >/dev/null 2>&1; then
    echo "Apple's command line tools are not installed."
    echo "Run:  xcode-select --install"
    echo "Then run this file again."
    exit 1
fi
clang++ -std=c++17 -O2 main_mac.cpp game.cpp glowworm.cpp firefly.cpp -o glowtail_local && ./glowtail_local
