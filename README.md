# Chess.com Voice Control

<img width="1280" height="800" alt="screenshot1" src="https://github.com/user-attachments/assets/13c1fceb-0ece-484a-9b21-ee4baebadf7d" />

A chrome extension to play on chess.com with voice commands by annotating with algebric system.

---

For more details, visit the Chrome Store:

https://chromewebstore.google.com/detail/vocalchess-voice-control/dmekkklalbdkpiadofffjfheglhegihl?authuser=0&hl=en

## Voice languages

Open VocalChess on Chess.com with **Alt+S** and choose **Language**. English is the default. Changing the language switches offline recognition, announcements, settings and command examples together. The extension remembers a playback voice for each language. Use **Preview voice** to hear a sample move. Automatic selection prefers Google US English for English. The picker accepts Google voices and voices labeled Natural, Neural, Premium or Enhanced in the selected language. If none are available, announcements stay silent and voice commands still work. Available voices depend on the browser and operating system.

| Language | Pawn | Knight | Bishop | Rook | Queen | King | Example | Castling | Confirm / cancel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [English](https://www.chess.com/terms/chess-pieces) | pawn | knight | bishop | rook | queen | king | knight f three | castle kingside / castle queenside | yes / no |
| [Français](https://www.chess.com/fr/lessons/le-mouvement-des-pieces) | pion | cavalier | fou | tour | dame | roi | cavalier en f trois | petit roque / grand roque | oui / non |
| [Deutsch](https://www.chess.com/de/terms/schachfiguren) | Bauer | Springer | Läufer | Turm | Dame | König | Springer nach f drei | kurze Rochade / lange Rochade | ja / nein |
| [Español](https://www.chess.com/es/terms/ajedrez-es) | peón | caballo | alfil | torre | dama | rey | caballo a efe tres | enroque corto / enroque largo | sí / no |
| [Português](https://www.chess.com/pt-BR/terms/pecas-xadrez) | peão | cavalo | bispo | torre | dama | rei | cavalo para f três | roque pequeno / roque grande | sim / não |

Say the starting square when two pieces can reach the same square, for example “Turm h eins nach g eins”. For promotion, say the promotion command, destination and desired piece, for example “promotion a huit cavalier”. Omitting the piece promotes to a queen.

## Lightweight Chrome release

Load the repository root directly as an unpacked Chrome extension. Only English is bundled. Run `node packaging/build.cjs` to produce `dist/VocalChess.zip` for distribution, using the same runtime files. Build outputs and extra model ZIPs are ignored by Git.

English works immediately. Selecting French, German, Spanish or Portuguese with voice input enabled downloads the selected data file from Alpha Cephei on first use with a board. Vosk reuses extracted files in the browser's Chess.com site storage. Clearing site data or changing browser profiles can require another download. The board and settings show download progress. A notification appears once the model passes verification. Wait for the Ready status before speaking. If loading fails, check the error under Language and click Retry. Recognition runs locally.

The lightweight build needs Node.js and Windows tar or Unix zip. The checked-in Vosk worker uses a cache-miss handler to request model data through an extension page. The downloader accepts only the listed archives and checks byte counts and SHA-256 digests before extraction. No remote JavaScript or WebAssembly is loaded. After replacing the bundled library with a pristine vosk-browser 0.0.8 copy, run `node packaging/patch-vosk.cjs` once. For newer versions, review the adapter first.

## Models and tests

The project uses unmodified [Vosk small models](https://alphacephei.com/vosk/models) for English (en-us-0.15), French (fr-0.22), German (de-0.15), Spanish (es-0.42) and Portuguese (pt-0.3) under the [Apache 2.0 license](models/LICENSE-2.0.txt). Only the selected recognizer is active.

Run `node --test` for command and settings tests. Run `node tests/check-vosk.cjs` from the project root to load English and any available optional test archives. Optional test ZIPs live outside the repo in `%LOCALAPPDATA%\VocalChess\models` on Windows or `~/.cache/VocalChess/models` elsewhere. Set `VOCALCHESS_MODEL_DIR` to override that location. A clean checkout needs no extra models or network access for the default tests.

### Recognition and regression tests

Say “knight B one D two” or “knight from B one to D two” to move the knight on b1 to d2. If the file is hard to distinguish, include “to” before the destination. Leave auto-confirm off to review the move before saying “yes”.

The English Vosk grammar contains chess words and example moves. Homophones such as “night” and “bee” are input corrections in the parser. Keep those out of the recognition grammar when adding vocabulary. Chess.com supplies the legal moves used to validate the result.

- `node --test` checks the parser on every pair of distinct squares for all six piece types in each language, including pairs that would be illegal on a board. The move selection tests supply competing moves for each destination and exercise both confirmation modes. They replay the spoken choices, including all four promotion types. Chess.com supplies the legal moves at runtime, so the tests simulate that interface.
- On Windows with PowerShell 7 and an English System.Speech voice, `node tests/check-vosk.cjs --speech` synthesizes commands in memory and sends them to the bundled English model at normal and one-tenth amplitude.
- The speech test includes every piece and destination by default, plus pairs of moves that share a destination. Add `--quiet-only` to run just the low-amplitude samples. Scores depend on the installed voice. Audio attenuation tests volume only. It cannot simulate a whisper, microphone noise or a particular accent.
