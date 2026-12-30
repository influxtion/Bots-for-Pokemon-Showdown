# Bots for Pokémon Showdown privacy policy

This policy covers version 1.0 of the Chrome extension. You can practice against bots without signing in. Battles run in your browser. The extension does not publish replays, keep a battle history, or change your ladder rating.

## Showdown tabs and teams

The extension finds or opens a Pokémon Showdown tab so it can add the **Challenge a bot** button and display practice rooms. It does not track your browsing history.

When you choose OU or Anything Goes or refresh the team list, the extension reads team names, formats, and identifiers from your browser and, if team sync is enabled, requests your team list from Pokémon Showdown. Chrome handles your existing Showdown session. The extension does not read your password or sign-in cookies.

Selecting a team copies it into the practice room. The extension requests a full account team from Showdown only when you select it. You can also paste a team. Edits in the practice room leave the saved original unchanged. The bot service does not receive your team library.

## Private chat and battle activity

Messages in the bot battle chat and lookup commands are processed in Chrome. The extension does not send the text to the bot service, other players, or a Showdown chat room. Typing `/clear` removes these messages from the battle log. If you follow the link from `/calc`, the damage calculator opens in a separate tab.

Choosing a move, switching Pokémon, or using a battle command changes the match. When you play a cloud opponent, the resulting events visible to that opponent are shared as described below.

## Network connections

- **All opponents.** The lobby checks availability with the practice service at `35-209-23-208.sslip.io`, hosted on Google Cloud. Battles can request artwork from `play.pokemonshowdown.com`. These services receive your IP address when your browser connects. The extension does not request GPS coordinates.
- **Local opponents.** Brock, Barry, and Youngster Joey choose moves in Chrome. The practice service does not need your team or battle events to run these opponents.
- **Cloud opponents.** For Red, Cynthia, Blue, and N, the practice service receives the format, the selected opponent, the opponent’s team, and its view of the battle so it can choose moves. Your full player team export stays in Chrome unless you also assign it to the bot. Information revealed during play, such as moves and nicknames, can be visible to the bot. Avoid including personal details in team data.

The service uses temporary queue and match identifiers. Connections use HTTPS and secure WebSockets. To connect to the practice service, the extension temporarily removes the Origin header from its own WebSocket handshake for that tab and match URL. This rule does not affect ordinary web browsing.

## Bug reports

Clicking **Report a bug** or following the link from `/bug` opens a draft on GitHub in a separate tab. The link gives GitHub the extension and Chrome versions, your operating system, the format, the opponent, the turn number and the last error. It leaves out teams and chat. Nothing is posted unless you submit the draft. Submitted reports are public.

## Storage and deletion

The extension saves display preferences locally. Removing it clears those preferences. Closing or reloading the Showdown tab discards the practice session, including the in-memory team copies and chat. Your separate Showdown team library remains intact.

Ending a cloud match releases its session. Closing the tab disconnects it. Abandoned sessions and queue entries expire. The service uses operational logs for reliability and troubleshooting. Logs can include event types, format, opponent, counters, and timings. The host limits its system journal to seven days and 200 MiB. Infrastructure providers may keep separate operational and error records.

## Data use and contact

The extension uses data to provide and maintain private practice battles. It has no advertising or analytics trackers. We do not sell user data, share it outside the approved uses of the extension, or use it for unrelated purposes, credit decisions, or lending.

For privacy questions or deletion requests, contact the developer through the Chrome Web Store listing or the [project support page](https://github.com/influxtion/Bots-for-Pokemon-Showdown/issues). GitHub issues are public. Do not post personal information, team exports, or session identifiers there.
