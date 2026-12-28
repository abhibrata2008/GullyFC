# Gully FC

**Six-a-side football in your browser.** Name your squad, pick your jersey color, and take on the computer or a friend. Each person controls one footballer at a time while AI teammates make runs, defend, and cover the goal.

[Quick start](#quick-start) · [Play a friend](#play-a-friend) · [Controls](#controls) · [Deploy](#deploy-on-vercel) · [Troubleshooting](#troubleshooting)

![A multiplayer match between two custom teams, viewed from behind the away player](guest.jpg)

## Quick start

1. Open `index.html` in a desktop browser with WebGL enabled. If you downloaded a ZIP, extract it first.
2. Choose **Adjust your team**. Edit the club name, select a jersey color, and click any of the six player names to rename them. Choose **Save team**.
3. Select **Play with computer** and press **W** or **J** to kick off. Press **F** in solo mode to practice free kicks.

Solo play works offline. Team preferences are saved in the current browser. No player account, database, package install, or build step is required.

## Play a friend

![Gully FC lobby with room controls and an editable six-player formation](lobby.jpg)

| Host | Friend |
| --- | --- |
| Choose **Host a room**. | Open the same deployed site and customize your team. |
| Share the invite link or 10-character code privately. | Open the link or enter the code, then choose **Join room**. |
| Check the opponent's lineup and choose **Start match**. | Wait for kickoff. Your camera follows your own player. |

Each room has two human players, one per team. Both browsers receive the team names, player names, and jersey colors. If the colors match exactly, the away side gets an alternate kit for that match.

**Keep the host window visible.** The host runs the match clock, AI, ball physics, and scoring. Hiding the host tab can pause play. Closing or refreshing the page ends the room. Create a new room for a rematch.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Move and turn | **W A S D** to move, mouse to look |
| Run forward / sprint | Hold left mouse / hold **Shift** while moving |
| Shoot or standing tackle | **Space** or right mouse |
| Curl a shot | Hold **E** and aim left or right while shooting |
| Ground / lofted / through / cross | Hold **J / U / I / O** to set power, then release |
| Switch defender | **Q** |
| Slide tackle / jockey / shield | **X / Z / L** |
| Fake shot / fake pass | **R / T** |
| Change camera | **C** |
| Pause or resume | **P** or **Esc** in solo play or as host |
| Free-kick practice | **F** in solo play |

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
| Room not found | Ask the host for a fresh invite link. Both browsers need the same deployment and pitch size. |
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
- **Match simulation** — [game.js](game.js) and [match.js](match.js)
- **Room synchronization** — [online.js](online.js)
- **Rendering and networking libraries** — [Three.js license](three-LICENSE.txt) and [PeerJS license](peerjs-LICENSE.txt)
- **Motion data** — [CMU motion capture credits and rebuild notes](MOTION.txt)
