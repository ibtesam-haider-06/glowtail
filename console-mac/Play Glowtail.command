#!/bin/bash
# Starts the game from this folder. A copy built on this Mac is used if there is one.
cd "$(dirname "$0")" || exit 1
if [ -x ./glowtail_local ]; then
    ./glowtail_local
else
    ./glowtail
fi
