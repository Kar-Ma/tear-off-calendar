#!/bin/sh
# Derives assets/board.jpg, the printed artwork the calendar shows, from the smooth master
# tools/art/board-master.png (macOS). Edit the master or the settings in halftone.swift, then
# run this; never edit board.jpg.
set -eu
cd "$(dirname "$0")/../.."
swift tools/art/halftone.swift tools/art/board-master.png assets/board.jpg
