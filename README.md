# Guess Who? — Standalone two-player edition

This version is a static website. It does **not** use Firebase, a database, player accounts, or a live multiplayer connection. Each person opens the same public link on their own device and runs their own independent board. Players communicate questions, eliminations, and character reveals themselves.

## Files

- `index.html` — website layout
- `style.css` — styling
- `app.js` — game interactions (no backend)
- `characters.json` — 100-character roster

## Publish free with GitHub Pages

1. Create a GitHub account at https://github.com/ if you do not already have one.
2. Create a **public** repository, for example `guess-who-game`.
3. Extract this ZIP on your device. Open the extracted folder.
4. Upload the contents of this folder to the top level of the repository. Make sure `index.html`, `app.js`, `style.css`, and `characters.json` are at the repository root, not inside another nested folder.
5. In the repository, open **Settings → Pages**.
6. Under **Build and deployment**, choose **Deploy from a branch**.
7. Select branch **main** and folder **/(root)**, then press **Save**.
8. Wait for the deployment. GitHub Pages will show a public link in the Pages section, usually `https://YOUR-USERNAME.github.io/guess-who-game/`.
9. Open the link on your phone, test the game, and send the same link to the other player.

Official GitHub guide: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

## How this version works

- Each player selects their own name and profile picture, and enters the opponent's display name/profile picture.
- Each player secretly chooses and locks a character on their own device.
- Clicking a character after locking eliminates/restores it on that player's board.
- Each player selects a final guess in the SNIPE selector. They ask the opponent to reveal their character, then confirm whether their guess was correct.
- Nothing is synchronized between devices. The game relies on the players communicating and being honest.

## Current image limitation

The roster has 100 character entries, but the `imageUrl` values are currently blank for most named characters. Those cards show initials/placeholders until verified image URLs are added. This package does not claim to include official film/series stills.


## Character images

The named character entries use individual external image URLs. Mr.18 and Mrs.11711 intentionally use anonymous icons. Images are hotlinked rather than bundled into this ZIP, so an internet connection is required and some source websites may occasionally block or change an image URL. The website retains its initials fallback if a remote image does not load.
