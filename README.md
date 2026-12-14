# Bellwake

An original, desktop-browser co-op hunt for **one streamer and up to 99 viewers** in the same private valley. Play with the people in the room or rehearse with a simulated crowd. The two modes are separate.

[Build plan and scaling milestones](GAME_PLAN.md) · [Asset credits](public/art/CREDITS.md)

![A rehearsal in the Verdant Reach](screenshots/raid.jpg)

## Start here

On this computer, open [Bellwake](http://127.0.0.1:2567). If the server has stopped, double-click **Play Bellwake.cmd**, leave its console open, then open that link in a desktop browser with WebGL 2. Stop the server with Ctrl+C in that console. A local link works only on the host computer.

On a fresh checkout, use Node 22.22 or a compatible newer release. Run `npm ci` once, then `npm run play`. After editing the client, rebuild with `npm run build`. After editing the server or shared rules, restart it. The production client is served by the game server on the same port.

## Three-minute stream rehearsal

1. **Start on the ridge.** Click the feather to choose Knight, Scout or Brawler and set your name. Drag to frame the vista. H hides and restores the HUD. Press Esc for the controls and the Performance setting.
2. **Head down the slope.** Move diagonally toward the glowing chest on your right and press E. The first chest adds four damage per hit. All seven are personal, heal you and grant 25 gold each.
3. **Call the crowd.** Press P, choose **Rehearse with 99 bots**, then Tab to focus Orrun. Hold W until the hunt reads about 30 m. Hold Q to throw the returning sun ring. Your first hit sends the bots into the fight. Keep the bot label visible when demonstrating the simulated crowd.
4. **Survive the slam.** Run out of the marked area. Jump on the final beat of a shockwave countdown or dodge just before impact. Try a close strike at the titan’s feet. A contributor earns 125 gold and a full heal on victory.
5. **Fly into Violet Hollow.** After Orrun falls, press Tab again to turn toward Vaela and run forward. Hold Space over a drop to glide. Strike Vaela to rally the bots. Both kills award a total of 250 gold before chests.
6. **Return to guests.** Press P and end rehearsal. This removes the bots, resets both bosses and allows guests to enter. Use a new realm for a clean scoreboard.

A player who falls returns to the starting ridge after four seconds. Each titan respawns after 65 seconds. Starting a new realm, refreshing the page or switching realms starts a fresh character session. Display name and outfit stay on this device.

## Controls

| Input | Action |
| --- | --- |
| WASD, hold R | Move, sprint |
| Left drag, right drag, wheel | Orbit, steer, zoom |
| Tab | Toggle focus on the nearest living titan |
| Left click, hold Q | Close strike, repeated throws |
| Shift, Space | Dodge, jump and hold to glide |
| E, M | Open a nearby chest, toggle the map |
| P, Esc, H | Realm menu, field guide, toggle HUD |

The simulation continues while the map and menus are open. The camera pulls back in close combat. Keep the boss in front of you when throwing.

## Private multiplayer

For a second player on this computer, use P → Invite → Copy invite link, open that link in a second tab and enter the separate realm password. Use P → Host to choose a new password. P → Join accepts a code or an invite link. The host already occupies a seat before they share the link.

**For remote viewers**, the local server must be hosted at a reachable HTTPS origin that supports persistent WebSockets. Nothing in this project publishes it automatically. Keep the host key private and off stream. Share the realm password only with intended players. A leaked password grants access to anyone with the link and an available seat.

### Single-server staging recipe

- Build the included Dockerfile with `docker build -t bellwake .`, or run the Node build directly on one host. The image runs as the node user and serves port 2567. The container recipe has not been run here.
- Set `HOST=0.0.0.0`, `PORT=2567`, `PUBLIC_ORIGIN=https://your-game-domain` with no trailing slash, and a long random `HOST_KEY` via the host's secret settings. The host key authorizes realm creation. Set it separately from the password you share with viewers. Non-loopback startup requires both the host key and origin.
- Route the public origin through a TLS reverse proxy to this one private port. Forward the WebSocket upgrade and all paths, including matchmaking and room connections. Enable compression for JS and static assets. Keep the process running during the event. Set an appropriate connection timeout and rate-limit failed joins and room creation at the edge. Keep sensitive request bodies out of logs. See [OWASP WebSocket guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).
- Open the hosted URL privately. Choose Host, enter the host key and set the room password. Copy the new invite. Verify from another network with a real browser, test disconnects, and rehearse a staged audience before announcing the link. The current process has in-memory room state. A restart ends sessions.
- Keep one instance until cross-process matchmaking is configured. There is no waiting room, automatic overflow or moderation panel yet. When full, keep further guests on the stream and rotate groups manually.

## Verification

With a server already running, use a second terminal in this directory.

```powershell
npm.cmd test
npm.cmd run load -- 100 65
```

The load driver opens a **separate** loopback realm. It tests an incorrect password, rejects an extra seat at capacity, moves clients into a single fight, makes them throw and dodge, and checks one payout per participant. An intentional rejection may print a connection warning. This driver uses real network clients without rendering. The in-game rehearsal uses one browser connection plus server-simulated allies. Neither measures 100 people's internet connections.

The 65-second exercise is deliberately short enough to cover one kill before respawn. Use the pass conditions in the [build plan](GAME_PLAN.md) before expanding access.

### Recorded checks on December 13, 2026

- The production build and all five automated movement and combat tests passed.
- A 65-second loopback room with 100 simulated network clients delivered 65,109 snapshots. The median time between arrivals was 100 ms, the 95th percentile was 115 ms and the 99th was 126 ms. All 100 clients saw the fight and received one payout each. These are arrival intervals on one computer, not network latency measurements.
- In headless Chrome, the Scout completed both encounters alongside 99 server-controlled allies, earned 250 gold and returned to solo play. Separate checks covered the chest bonus, map, invite screen and combat damage.
- A clean production dependency install started with a host key and an origin restriction. Two isolated Chrome sessions entered the same password-protected realm on loopback.

![Vaela flying above a simulated raid in Violet Hollow](screenshots/vaela.jpg)
