#!/bin/bash
# Double-click to run WristAR locally (macOS). Close this window to stop.
cd "$(dirname "$0")"
PORT=8123
# free the port if an old copy is still running
lsof -ti tcp:$PORT -sTCP:LISTEN | xargs kill 2>/dev/null
( sleep 1; open "http://localhost:$PORT/?v=$(date +%s)" ) &
python3 serve.py $PORT
