# Gully FC

**Six-a-side football in your browser.** Name your squad, pick your jersey color, and take on the computer or a friend. Each person controls one footballer at a time while AI teammates make runs, defend, and cover the goal.

[Quick start](#quick-start) · [Match day](#match-day) · [Play a friend](#play-a-friend) · [Mobile](#mobile-controls) · [Desktop](#desktop-controls) · [Deploy](#deploy-on-vercel) · [Troubleshooting](#troubleshooting)

![A multiplayer match between two custom teams, viewed from behind the away player](guest.jpg)

## Quick start

1. Open the deployed site or open `index.html` in a browser with WebGL enabled. Select **Desktop** or **Mobile**. If you downloaded a ZIP, extract it first.
2. Choose **Adjust your team**. Edit the club name, select a jersey color, and click any of the six player names to rename them. Choose **Save team**.
3. Pick **Neighbourhood dirt**, **Grass field** or **Fenced court**. Choose **Match length** from 1 to 90 minutes total. The default is 3 minutes with two 90-second halves. The host sets both choices for a room.
4. Select **Play with computer**. After the preview, press **W** or **Space** on desktop or tap **Pass** on mobile to kick off. For free-kick practice, press **F** or tap **Free kicks** before kickoff.

Solo play works offline. Team preferences are saved in the current browser. No player account, database, package install, or build step is required.

## Creator settings

Edit [settings.js](settings.js) and redeploy to change the published defaults. The file lists the gameplay features, mouse controls, pass assistance and time of day. The pause menu has no gameplay switches. Team customization, pitch selection and match length remain in the lobby.

## Match day

After the Gully FC crest fades out, choose your controls and set up a match. The 12-second camera sweep shows both clubs, their six players and their 2–2–1 formations before settling at the centre circle.

The 15-second halftime break shows the score and counts down to the away team's kickoff. The preview and break take no time off the match clock.

At full time, both teams’ scores appear with your result. The winning team celebrates on the pitch. Choose **Play Again** for a fresh match with the same teams, ground and duration. In a room, both players must choose **Play Again**. Choose **Lobby** to leave the room.

## Play a friend

![Gully FC lobby with room controls and an editable six-player formation](lobby.jpg)

| Host | Friend |
| --- | --- |
| Choose **Host a room**. | Open the same deployed site and customize your team. |
| Share the invite link or 10-character code privately. | Open the link or enter the code, then choose **Join room**. |
| Check the opponent's lineup and choose **Start match**. | Wait for kickoff. Your camera follows your own player. |

Each room has two human players, one per team. Both browsers receive the team names, player names, and jersey colors. If the colors match exactly, the away side gets an alternate kit for that match.

**Keep the host window visible.** The host runs the match clock, AI, ball physics, and scoring. Hiding the host tab can pause play. For a rematch, keep both windows open and choose **Play Again** on both devices. If either player closes or refreshes the page, the room ends and the host needs to create a new one.

## Mobile controls

Turn your phone sideways for more space. Drag the left joystick to move and swipe the pitch to turn the camera. Hold **Sprint** while moving. Tap **Shoot / Tackle** to shoot with the ball or tackle without it.

Hold **Pass** to build power and release to pass. **More** opens lofted passes, through balls, crosses, curl and fakes. **Skills** shows seven moves. Use **Back** to return to the main buttons. Before solo kickoff, tap **Free kicks** to practice.

Each player can choose their own controls in a room. Use **Change controls** at the bottom of the lobby to switch before playing.

## Aim a restart

Move the mouse left or right to turn the kicker and the camera. On mobile, swipe the look area. The dotted line shows your aim. After you turn toward a teammate, their name appears above them. Press **Space** to pass or throw to that player.

Use **left click** to shoot a free kick, cross from a corner or play a long goal kick. At a penalty, move the marker across the goal and left-click to shoot. Kickoffs and indirect restarts are passes. In a friend room, the player taking the restart controls the aim.

## Desktop controls

| Action | Keyboard or mouse |
| --- | --- |
| Move and turn | **W A S D** to move, mouse to look |
| Run forward / sprint | Hold right mouse / hold **Shift** while moving |
| Shoot or standing tackle | **Left click** or **B** |
| Curl a shot | Hold **E** and aim left or right while shooting |
| Ground / lofted / through / cross | Hold **Space / U / I / O** to set power, then release. **J** also plays a ground pass |
| Switch defender | **Q** |
| Slide tackle / jockey / shield | **X / Z / L** |
| Fake shot / fake pass | **R / T** |
| Change camera | **C** |
| Pause or resume | **P** or **Esc** in solo play or as host |
| Free-kick practice | **F** before solo kickoff. Press **F** again to return to the match |

**Skill moves** work best with the ball close. Hold **A** or **D** to choose a side.

| 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- |
| Ball roll | Step-over | Drag back | Flick up | Body feint | Roulette | Elastico |

## Deploy on Vercel

1. Push the project files to GitHub with `index.html` at the repository root. If using a ZIP, upload its extracted contents.
2. In [Vercel](https://vercel.com/new), import the GitHub repository.
3. Select **Other** as the framework preset. Keep the root directory at the repository root, enable the **Build Command** override, and leave the command empty. Keep the default output directory.
4. Choose **Deploy**. Open the production URL on two computers and try a room. Check both lineups, move each player, and verify that both screens show the same score.

No environment variables are needed for the default setup. See [Vercel's static build settings](https://vercel.com/docs/builds/configure-a-build) and [GitHub integration guide](https://vercel.com/docs/git/vercel-for-github).

## Troubleshooting

| Problem | What to try |
| --- | --- |
| Room not found | Ask the host for a fresh invite link. Check that both players are using the same version of the game. |
| Match stops advancing | Bring the host window to the foreground and choose **Resume**. |
| Connection times out | Try a different network. Some network configurations require a [TURN relay](https://peerjs.com/client/faq). |
| Controls feel unresponsive | Click inside the pitch to capture the mouse. Press **Esc** to release it. |
| Names are missing on another device | Team preferences are local to the browser. Set up the squad again on that device. |

## How multiplayer works

[PeerJS Cloud](https://peerjs.com/client/getting-started) helps the two browsers connect. WebRTC carries guest controls to the host and match snapshots back to the guest. Each browser renders its own camera, so cosmetic effects may differ. Match history is not saved.

Share invites only with trusted friends. Anyone with a valid invitation can take the open slot. A direct connection may reveal network addresses to the other player. Use nicknames for your squad.

## Development and credits

Run `node match.test.cjs` from the source directory to check match rules, movement, and replays. The tests use a mock renderer. Check graphics and room connections separately in two visible browser windows.

- **Lobby and team setup** — [lobby.js](lobby.js) and [lobby.css](lobby.css)
- **Match presentation** — [presentation.js](presentation.js) and [presentation.css](presentation.css)
- **Match simulation** — [game.js](game.js) and [match.js](match.js)
- **Room synchronization** — [online.js](online.js)
- **Rendering and networking libraries** — [Three.js license](three-LICENSE.txt) and [PeerJS license](peerjs-LICENSE.txt)
- **Motion data** — [CMU motion capture credits and rebuild notes](MOTION.txt)

## Match assets and sound

Choose Desktop or Mobile to start the lobby playlist. The selector at the top lets you pick any of the nine supplied DavidKBD tracks or turn music off. The music stops when you enter the match. Use **Sound on** in the match toolbar to mute the crowd and effects. Music playback needs a browser with Ogg Vorbis support.

- **Soccer fields by MrJaneLAB** — three pitches, markings, goals, fences, benches, flags and surrounding streets from Neighbourhood Soccer Fields. Each pitch fits the existing match dimensions. The grass and court nets follow the simulated net. The dirt pitch has open wooden goals. All three use the dirt scene’s houses, terraces, walls, floodlights, cables, grass tufts and clear-sky panorama. Extra stands, animated crowds and sideline staff are off by default. The creator can enable them in [settings.js](settings.js) using entries 87–89.
- **HighPSI Studios** — SoccerBall LOD0 and PBR maps, CC0 1.0.
- **Quaternius** — Universal Animation Library Standard, CC0 1.0. Walking, jogging, sprinting and reaction clips complement the selected football animations. Full joint rotations drive the players. Kicks, tackles and throws still use the game’s contact poses.
- **Characters** — all four supplied characters appear on the pitch. The animated GLB retains its original skin weights. The three static models use custom bindings to the same 65-joint skeleton. Team colours tint the shirts while the original kit designs vary.
- **Music** — DavidKBD, Interstellar Essential Edition. **Effects** — Football (Soccer) Pack Vol 1 supplies the crowds, kicks, passes, whistles, impacts, slides, saves and goal sounds.

The assets directory is required for play. Keep the original downloads and conversion workspace private. The field pack permits use in a finished game with the credit above and prohibits standalone redistribution. Check the original character, audio and animation download terms and complete any required attribution before public distribution.
