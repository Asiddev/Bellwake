# Bellwake • Build plan

**Prove that a streamer and 99 viewers can share one memorable hunt.** A new player should see the giant before learning the controls, find a chest in their first minute, and contribute with one well-timed throw. A spectator should understand the threat from the silhouette, the windup and the response of the crowd.

![Opening ridge in the playable prototype](screenshots/vale.jpg)

## The first public test

Run one private, password-protected valley. Keep all 100 players in the same combat simulation and let viewers watch the stream without opening a game connection. Hold the streamer’s seat by having them host first. Start with two bosses and three outfits sharing a single physical combat kit. Keep the opening independent of audience size.

| Milestone | Deliverable | Evidence needed to move on |
| --- | --- | --- |
| Playable now | Verdant Reach, two titans, seven personal chests, party link, bot rehearsal | Complete both hunts in one browser and verify the shared payout with the separate client load driver. |
| Private technical rehearsal | Single-region HTTPS host, operator controls, basic metrics and join protection | Run 10, then 25, then 50 remote players. Verify joins, reconnects, chest claims, attack readability and frame time on the weakest target machine. |
| 100-person event | One streamer and 99 invited viewers, waitlist, capacity indicator and moderation | Sustain 100 active clients for 30 minutes and at least three boss cycles. Run one full reconnect drill. Check that every contributor receives exactly one reward per kill. |
| Wider release | Persistent identities, stream events and additional valleys | Rehearse an outage of each outside service. Preserve ordinary gameplay and inventory through retries. |
| Cross-realm play | One isolated 11v11 match and opt-in surprise encounters | Test ties, disconnects, abandoned matches and transfers before enabling stakes. |
| Large raid | Multiple bounded rooms with a single encounter coordinator | Reconcile damage, phases and rewards during a room restart. Record sustainable capacity and cost at each scale. |

### Proposed technical targets

- Measure a **30 Hz server simulation** with p95 step time under 25 ms, leaving time within the 33.3 ms tick. Track actual step time, event loop lag, outbound bytes, queued messages, population and disconnect rate per room. The current load driver measures receipt intervals, not CPU time.
- Target 60 fps at 1080p on the streamer's PC while broadcasting, and 30 fps at 720p in Performance mode on the lowest supported laptop. Measure both during the densest fight. Verify at 50, 100 and 180 ms round-trip delay with jitter.
- If the crowd overwhelms a browser, lower shadow cost, crowd detail and effects first. Keep boss tells and the local hero visible. If the server misses its budget, close admissions, return to the last stable group size and investigate before raising the cap.

## What runs today

**Client.** TypeScript, Vite and [Three.js WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html). The skyline, color bands, windblown flowers, armor inlays, masks and bells give the realm its own identity. The current valley is about 290 m across. The castle and outer peaks provide a backdrop. An instanced crowd uses simplified poses beyond the ten nearest allies, and close allies can be hidden to keep the camera clear. [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html) also batches landscape details.

**Movement.** The local browser predicts input at 30 Hz. The server accepts bounded movement requests, advances the authoritative character, acknowledges input sequence numbers and returns corrections. The client replays pending inputs. Terrain height is analytic. A [Rapier kinematic character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) resolves the major obstacles. Small scenery is decorative. Players can pass each other. Attack animations begin locally. The server owns range, facing, cooldowns, enemy health, damage, revivals and loot.

**Networking.** One Node.js [Colyseus room](https://docs.colyseus.io/room) owns one realm. A private listing and a separate [room authentication check](https://docs.colyseus.io/auth/room) protect it. Knowing the room ID alone is insufficient. [Colyseus visibility rules](https://docs.colyseus.io/matchmaker/visibility) explain the distinction. Every third tick, the room sends a ten-per-second update containing the player's own state, both bosses and up to 99 nearby poses in a square region. The current per-player scan grows quadratically. Keep this room capped until measurements justify a change.

**Session limits.** A 25-second reconnection window handles brief drops. Progress is held in process memory. Accounts, a durable inventory, Twitch or YouTube integrations, PvP, a waiting room, world streaming and global boss health are future milestones. The current gold counter has no spend or trading system.

## Make exploration worth returning to

Build three connected regions around the same landmarks a streamer can call out by name. Expand one route at a time with a distinct movement challenge, two shortcuts and a cooperative reward.

- **Crownwood.** Glide through the giant flowering tree. Ring three suspended bells in any order to open the root vault. Grow shortcuts from the roots after Orrun falls.
- **Cinder Spine.** Follow cooling lava channels and ride thermal columns to a volcanic ridge. A basalt burrower exposes its back only when players lure it into a cooling pool.
- **Violet Hollow.** Expand Vaela’s clearing into a luminous forest. Mirror the incoming dive in pools below the canopy. Players on opposite ledges send a returning ring through the same updraft to break her shield.

Stream terrain in measured cells with a low-detail horizon mesh. Preload adjacent collision before crossing a boundary, including during glides. Store chest and encounter IDs in versioned region data. Use compressed textures and shared material palettes. Have players measure time to their first discovery and identify which landmarks they can navigate to without the map.

## Stream-driven encounters

Start with Twitch after the human playtest. Let the host link their channel via [Twitch OpenID Connect](https://dev.twitch.tv/docs/authentication/getting-tokens-oidc/). Keep the game invite flow independent. Sample audience count using [Get Streams](https://dev.twitch.tv/docs/api/reference/streams) and receive votes through [EventSub chat](https://dev.twitch.tv/docs/eventsub/reference/chat). Verify [webhook signatures](https://dev.twitch.tv/docs/eventsub/handling-webhook-events/) and deduplicate deliveries. Chat may choose among server-defined modifiers, such as a wind boost or extra treasure.

| Sustained audience | Proposed bonus event |
| --- | --- |
| Below 5,000 or offline | Both regular bosses, all chests and a host-triggered hunt |
| 5,000 | Rare wandering beast on the Crownwood trail |
| 10,000 | Cinder Spine zone encounter |
| 50,000 | Mythic titan shared across eligible rooms |

Require two minutes above a threshold, queue only the highest eligible event and apply a cooldown. Freeze an active event’s tier until completion. If the count is stale or unavailable, stop new audience-triggered spawns and finish current fights. Later add [YouTube viewer counts](https://developers.google.com/youtube/data/reference/rest/v3/videos) and [live chat](https://developers.google.com/youtube/data/reference/rest/v3/liveChatMessages/streamList). Treat hidden counts as unknown.

Scale boss durability from participating adventurers. Offer a modest, capped rare cosmetic chance and recovery buff based on distinct active players in the zone. A viewer count never proves who played. Record participation, including assists, before granting rewards.

## Realm clashes and surprise invasions

**Splitspan battleground.** Each streamer picks ten viewers. Transfer the two parties into a separate 22-seat instance. Fight over three bell towers on a broken viaduct. Each controlled tower scores one point every five seconds. First to 150 or the higher score after eight minutes wins. On a tie, one final central capture wins. Disable stream buffs and normalize gear.

Each side can voluntarily reserve the same small amount of in-game treasury gold or one tradable supply cache before the match. Show the stake to both captains. Pay the winner from escrow exactly once. Refund cancelled or unresolved matches. Keep equipped items and personal chest rewards protected. Start playtests with zero stakes.

**Invasions.** A volunteer activates a cracked bell in a marked wilderness area. Match a similarly equipped visitor from an opted-in partner realm for a timed duel. Give the defender a warning and a visible escape route. Exclude spawn points, active raids and recently invaded players. A guest receives a short-lived encounter ticket with no access to the private realm password. Keep rewards cosmetic until abuse monitoring and reporting are in place.

## Going beyond one room

1. Replace the full visibility scan with a spatial hash and prioritize threats, party members and nearby players. Keep visual updates to roughly 50–100 peers, lowering frequency for distant players. Benchmark the serialization path before selecting [Colyseus per-client state filtering](https://docs.colyseus.io/state/view).
2. Add a realm directory, waiting room and a shared Redis driver and presence service. [Colyseus scales by distributing rooms across processes](https://docs.colyseus.io/scalability). Start with ten measured 100-seat rooms for 1,000 participants. For 10,000 players the arithmetic is 100 such rooms, or 50 at 200 only after the higher cap passes its own test. Measure actual machine count and reserve capacity separately.
3. Assign a single coordinator to each shared titan. Rooms resolve local hits and submit damage batches keyed by encounter, room and sequence number. Persist accepted batches and the authoritative phase revision. Send updated health and scheduled phase transitions to all rooms. Repeated batches cannot double damage. A disconnected room resynchronizes before settlement.
4. Put identity, inventory, chest claims, gold transfers and encounter settlement in PostgreSQL. Use unique reward keys per account and encounter plus transactional ledger entries. Redis handles transient coordination. Test a repeated kill notification, a network partition and a restarted coordinator with a still-open claim.
5. Use distributed load generators away from the server, plus real browser clients. Raise capacity in stages. Decide whether to proceed on measured frame times, continuity, bandwidth, reward correctness and cost per player-hour.
