#!/bin/sh
# Double-click to start Chez Moi on this Mac. It also connects Claude Code, Codex and local AI. Only this computer can connect to it.
cd "$(dirname "$0")" && exec python3 tools/bridge.py --open
