# Action Economy Tracker — Owlbear Rodeo

Track D&D-style resources on character tokens and attach shared image notes from Owlbear assets. No external database or third-party account is needed.

## GitHub Pages deployment

1. Create a public GitHub repository named `action-economy-tracker`.
2. Extract the ZIP and push **all** project files (including `.github/workflows/pages.yml`) to the `main` branch using Git or GitHub Desktop. Do not upload the ZIP itself.
3. In repository **Settings → Pages → Build and deployment**, choose **GitHub Actions** as the source. Run the **Deploy Owlbear Extension** workflow in Actions if it has not started automatically.
4. Wait for the workflow to be green. Open the deployed URL and append `/manifest.json`, for example `https://YOUR-USERNAME.github.io/action-economy-tracker/manifest.json`. The workflow bundles the official SDK and writes absolute manifest URLs using the actual Pages base URL.
5. In Owlbear Rodeo, Add Extension to your profile using the manifest URL, then enable it in the room. Everyone in the room must have the extension loaded/enabled to see the local badge and use the note viewer.

## Using it

- Right-click a CHARACTER token → **Action Economy**, or open the extension icon. Select several tokens for group tracking/reset.
- Click **Start tracking**. A label above the token shows `A ● B ● R ● M 30`. Filled circles mean available; empty circles mean spent. The label follows the token. `▣ N` shows the number of image notes.
- Click Action, Bonus or Reaction to spend one; click again at zero to restore it to its configured maximum. Movement buttons subtract/add the configured increment manually; moving a token does not automatically spend movement.
- **Settings** changes each resource maximum and movement increment. **Reset turn** refills them; the GM can reset the entire tracked scene. Reset keeps notes.
- To attach a note: upload the image to Owlbear as usual, drag it from the asset dock to the active scene, right-click the target token → **Image Notes** → **Add image**, select the scene image, optionally enter a title, and attach. Click the note's title in the list to enlarge the image. Notes are shared with everyone able to see the token. Never attach a private image unless you intend to share it.
- The note stores the source scene image ID and its Owlbear image URL (not a new upload). Keep the source image/asset available for best reliability. If the URL becomes unavailable, add the original asset to the scene again and reattach the note. Adding a note automatically enables tracking if necessary. Up to 12 notes per token.
- **Stop tracking** removes the token's tracker metadata and attached note references, not the token or original images.

## Development / verification

```sh
npm install
npm test
npm run build
npx serve dist
```

For localhost testing, add `http://localhost:3000/manifest.json` to your profile (use the actual port). To build for a custom host set `PAGES_URL` to the public base URL before `npm run build`.

Unit tests cover resource changes, bounds, notes/refill, token selection, visibility, badge placement logic and shared scene mutations using a mock SDK. Browser/room integration must be tested in Owlbear with the published manifest:

1. GM and another player open the same room; enable character update permissions for applicable players.
2. Track two tokens; spend an action and verify both clients' labels reflect the same state. Move, resize, hide and delete a tracked token; verify label behavior.
3. Add a public image from the scene, view it in both clients, refresh/rejoin, and verify the note persists. Reset a turn and ensure the note remains. Remove the note and verify both clients update.
4. Verify owner-only character permissions and that a hidden token cannot show notes or indicators to a player.

## Implementation notes / limits

- Owlbear's asset API exposes uploads but not a library-wide asset browser. The source must be an image already placed in the scene. Only still images are supported.
- Shared state lives in namespaced scene item metadata. The extension renders client-local badges from it, so the markers do not create shared editable scene objects or require attachment-create permissions. As with other scene extensions, each viewer needs the extension enabled. The badge itself is non-interactive to avoid interfering with dragging tokens; click the token's Image Notes context item, or a note in the panel.
- Characters only (image items on the CHARACTER layer); movement is manual and uses feet. No link to an initiative tracker is assumed.
- GM/players can update according to the room's character permissions. Metadata is not intended for secrets.
