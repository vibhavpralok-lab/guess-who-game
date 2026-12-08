# Guess Who? — Real-time online multiplayer

This version opens directly to the 100-character Guess Who board. Players are assigned to a shared live match in the background; no names, profile pictures, room codes, lobby, or manual joining are shown.

## Files to upload to GitHub

Upload every file in this ZIP directly to the repository root:
- `index.html`
- `style.css`
- `app.js`
- `characters.json`
- `firebase-config.js`
- `database.rules.json` (copy its contents into Firebase Database Rules)
- `README.md`

## One-time Firebase setup

1. Open https://console.firebase.google.com/ and create a Firebase project.
2. In Project settings > General, add a Web app. Register it with any nickname. Copy the Firebase config object.
3. In Authentication > Sign-in method, enable **Anonymous** sign-in.
4. In Build > Realtime Database, create a database. Choose a nearby European location if offered. Start in locked mode.
5. Copy the database URL shown on the Realtime Database page.
6. Open `firebase-config.js` and replace every `PASTE_...` placeholder with the matching values from your Firebase Web App config. Make sure `databaseURL` is exactly the URL shown for your database.
7. In Realtime Database > Rules, replace the rules with the complete contents of `database.rules.json`, then Publish.

The Firebase web config is intended to be included in a browser website. Do not put passwords, service-account keys, or private credentials in this file. The database rules protect private character picks so each player can read only their own secret pick.

## Publish / update with GitHub Pages

1. Open your existing public GitHub repository.
2. Upload all files from this ZIP to the repository root, replacing the old files.
3. Commit the changes.
4. In Settings > Pages, use Deploy from a branch, `main`, `/(root)`.
5. Wait for GitHub Pages to publish, then open the site link.

## How to play

1. Both players open the same website link.
2. Each chooses their own profile picture and enters their own player name.
3. One player selects **Host a room** and shares the six-character room code.
4. The other selects **Join a room** and enters that code.
5. The lobby shows both players. Both enter the board and secretly choose a character.
6. Each secret pick is stored under that player's private Firebase path. The other player cannot read it.
7. Once both picks are locked, the match is live. Each player eliminates/restores cards on their own board.
8. Use the live room chat to ask and answer questions. A SNIPE message lets the opponent confirm whether the final guess was correct.

## Important limitations

- Room creation, joining, lobby, readiness, presence and chat use Firebase Realtime Database.
- Each player's elimination board is local to that device; eliminated cards are not mirrored to the opponent.
- The SNIPE result is confirmed by the opponent, not automatically verified by a trusted server.
- Anonymous Firebase sign-in means no account or password is required. Rooms are intended for two people with the code.
- Automatic matchmaking uses an internal Firebase match record; players do not need to see or enter any room code.
- Character portraits are external image URLs. If a host blocks an image, the card shows initials instead.
