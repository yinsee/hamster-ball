#!/bin/sh
# Makes assets/cute.woff2 with only the characters that the game uses. Usage: tools/font.sh ZCOOLKuaiLe-Regular.ttf
T=$(mktemp); cat src/*.js index.html assets/house.json > "$T" && python3 -m fontTools.subset "$1" --text-file="$T" --flavor=woff2 --output-file=assets/cute.woff2
