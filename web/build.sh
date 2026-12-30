#!/bin/sh
# Builds the page into web/dist, ready for any static host.
set -eu
cd "$(dirname "$0")/.."
mkdir -p web/dist/examples
blood build blood_cpu.main --target wasm32-unknown-unknown --emit cdylib -o web/dist/cpu.wasm
cp web/index.html web/style.css web/app.js web/cpu.js web/dist/
cp examples/*.asm web/dist/examples/
