# Guess Who? — Real-time online multiplayer

This version opens directly to the 99-character Guess Who board. Players are assigned to a shared live match in the background; no names, profile pictures, room codes, lobby, or manual joining are shown.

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
2. Each player secretly chooses and locks one character.
3. The board updates when either player joins; the opponent's online status is shown.
4. Each player eliminates/restores cards on their own board.
5. Use the live chat to ask and answer questions. A SNIPE message lets the opponent confirm whether the final guess was correct.

## Important limitations

- Room creation, joining, lobby, readiness, presence and chat use Firebase Realtime Database.
- Each player's elimination board is local to that device; eliminated cards are not mirrored to the opponent.
- The SNIPE result is confirmed by the opponent, not automatically verified by a trusted server.
- Anonymous Firebase sign-in means no account or password is required. Rooms are intended for two people with the code.
- Automatic matchmaking uses an internal Firebase match record; players do not need to see or enter any room code.
- Character portraits are external image URLs. If a host blocks an image, the card shows initials instead.


## Image credits

- Virat Kohli portrait: Anand Anil, Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), [source file](https://commons.wikimedia.org/wiki/File:Virat_Kohli_portrait.jpg).
