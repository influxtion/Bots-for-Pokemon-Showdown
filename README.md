# Showdown Bots

## Install in Chrome

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the **extension** subfolder of this project. It contains manifest.json. When using the ZIP, extract it first and choose the folder containing manifest.json.
3. Refresh [Pokémon Showdown](https://play.pokemonshowdown.com/). Choose **Challenge a bot** under Battle! or click the extension icon. The icon also works if the site layout changes.
4. Select a format and click **Play** next to a trainer. You can also select a trainer and use **Battle!** on the left. The lobby and private match open inside the current Showdown page. The toolbar button reuses a Showdown tab in the same window, opening Showdown if needed. Keep the extension folder in place.

No Electron installation, local server, cloud credentials or npm setup is needed to play. Chrome 120 or later is required. If you edit extension files, reload the extension on the extensions page and refresh Showdown.

## Trainers and formats

| Trainer | Engine | Where | Gen 9 formats |
| --- | --- | --- | --- |
| Red | Foul Play | Google Cloud | Random Battle, OU, Anything Goes |
| Cynthia | Foul Play Medium | Google Cloud | Random Battle, OU, Anything Goes |
| Blue | Foul Play Casual | Google Cloud | Random Battle, OU, Anything Goes |
| N | Metamon / Kakuna | Google Cloud | OU |
| Brock | Heuristic | Browser | Random Battle |
| Barry | Greedy | Browser | Random Battle |
| Youngster Joey | Random | Browser | Random Battle |

OU and Anything Goes need both teams. Keep Showdown open in the same Chrome window and sign in to list both account and browser teams. Selecting either format loads Gen 9 team names automatically. Use the dropdowns to select each side. Teams for the selected format appear first. Use **Refresh teams** after changes. You can also paste exports or pick the sample for either side. If team sync is disabled in Showdown, only local teams appear. Save any unsaved changes there first. Imports are copies. Both teams must pass the simulator’s legality checks.

Click the gear for light or dark mode and five classic Showdown wallpapers. Switch between **Home**, **Teambuilder**, **Bots** and your battle from the Showdown room bar without disconnecting. A compact bar appears when the room tabs do not fit. A match stays active until you finish, forfeit, close the tab, or the server times out. Select **Edit** on either team preview to change that export before starting a match.

Use **Fast mode** to skip animations. Click the **×** on the battle tab and confirm **Forfeit** to return to Bots. Uncheck **Close after forfeiting** to keep the result open for a rematch. Finished battles close immediately with **×**. **Rematch** starts a fresh session with the same trainer and format. Team exports carry over until you edit them or close the tab. Random Battle rolls new teams.

## Hosting and privacy

The service is the same Evolved endpoint at https://35-209-23-208.sslip.io. The lobby checks /v1/info. Cloud sessions use the full preset, server-side resource caps, queue check-ins, WSS and session deletion. A rematch consumes a fresh start under the shared service limits. If another battle is active on the same network, end it first. The service may throttle repeated starts. Closing the tab disconnects the socket. Abandoned queue tickets and sessions expire on the host.

The desktop server rejects WebSocket handshakes with a browser Origin header. For compatibility, extension/cloud.js installs a temporary Chrome session rule to omit Origin only for this extension ID, hosting tab and exact WSS URL returned for that session. The rule is removed after the handshake. It cannot modify ordinary website requests. The host permissions cover the Showdown site for the launcher and optional team selection, plus the Evolved host for the practice protocol. No account tokens are needed. No Google Cloud settings were changed.

Matches run inside the extension with @pkmn/sim and @pkmn/randoms. They can differ from the exact simulator revision installed on desktop. Only the bot’s side receives cloud inference. The extension sends the bot team for team formats and uses extractChannelMessages to separate private battle data. The local bots use Evolved’s app/simple-bots.js with the filesystem loader replaced by the simulator Dex. See extension/about.html for privacy and credits.

## Source and verification

The Chrome package is already built. To rebuild the simulator on Node 24, run `npm ci` and `npm run build`. Source is in src/simulation.js and src/simple-bots.cjs. The other extension files ship directly. The pinned dependency tree is in package-lock.json.

The classic client in extension/client comes from the supplied Pokémon Showdown Desktop project. Its revision information is in extension/client/SHOWDOWN-CLIENT-SOURCE.md. The original desktop builder is included as src/upstream-build-client.cjs.txt for reference. This extension replaces the bootstrap and socket transport with an in-memory client, removes frame logging and the unused Gen 5 sprite lookup, hides public room controls and uses the manifest CSP. The supplied trainer art and sample team are from the desktop project. The project's AGPL license and upstream notices are retained. This is an unofficial extension.

For browser tests, install the matching Chrome for Testing via `npx playwright-core install chromium` or set CHROME_BIN to a compatible Chromium executable supporting unpacked extensions. Tests use a disposable profile.

- `npm test` checks private frame routing, three local bots, a simulated queue, invalid teams, forfeits and rematches.
- `npm run test:entry` visits the live public site in a temporary profile and tests the launcher and a fixture team. It also plays a private local match and switches rooms. Set CLOUD_ROOM=1 to run it with a single private cloud match instead. It does not play a public battle.
- `npm run test:cloud` uses four real cloud starts. Set FULL=1 to run the games to completion instead of forfeiting after the early turns. This uses the normal shared capacity and rate limits.

The trainer screen uses the classic client wallpapers from the provided desktop source checkout. Artist credits appear in display settings and on the privacy page. The build also extracts special-form icon positions from the bundled battledata.js file.

The ZIP is for local unpacked installation. No store publication is part of this build.


