# Moves of players

One file is one move: what a player told their AI and the code that came out of it. Each is a commit by its author. A changed move replaces its older file, the history stays in git.

These files are data for the living world. **Do not run them outside of it:** they were written by strangers and their agents, and only the cage in `living/server/cage-thread.js` is made for them. The checks of this repository never execute them.

`log.jsonl` is the list of what has been stored. Files here are written only by `living/tools/moves_to_git.py`. To get your moves in, play: https://moves.flyreelstudio.eu/world/
