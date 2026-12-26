# Workout

A personal fitness tracker for phone and desktop. It stores encrypted snapshots in a private GitHub repository and keeps an encrypted draft on each device. See [PRODUCT.md](PRODUCT.md), [DATA.md](DATA.md), and [TECHNOLOGY.md](TECHNOLOGY.md) for the intended product.

## Getting started

Create a private GitHub repository and a fine-grained personal access token with **Contents: read and write** access to that repository. Open the app, enter the owner, repository name, token, and a strong passphrase, then connect. If GitHub reports that an empty repository has no default branch, initialize it with a README first. Save from the app to create the first snapshot.

In **Settings**, use **Show recovery code** and store it privately. The code can unlock a saved snapshot if you forget the passphrase; it is active only after a successful save. To use the app on another device, choose **Pair a device**, then scan the QR code or copy the setup JSON and paste it on the other device's setup screen. Both contain your passphrase and token, so treat them like a password. Alternatively enter the repository details and passphrase or recovery code manually.

The app checks the shared snapshot when opened. If a different shared version exists, it replaces an older local draft. Changes are kept in an encrypted local draft and uploaded only when you press **Save**. If a save fails, the draft remains for a manual retry. Browser storage can be cleared or evicted, so save regularly. GitHub's file APIs have a 100 MB maximum; as route histories grow, the app may eventually require a different storage strategy.

On iPhone, add the site to the Home Screen from Safari's Share menu. Timer sounds and location tracking depend on browser and operating-system behavior: iOS may suspend them when the screen locks or the app is backgrounded. Ambient sounds can also be silenced by the device's silent setting. These behaviors need validation on the target iPhone. Route maps load tiles from OpenStreetMap when opened; the tile provider can infer the area being viewed.

## Development

Use Node 24 and npm:

```sh
npm ci
npm run dev
npm run format:check
npm run lint
npm test
npm run build
npx playwright install chromium webkit
PW_PREVIEW=1 npm run test:e2e
```

Run `./.hooks/install.sh` once per clone to enable the commit-message hook.

## Storage design

`src/domain` defines validated app data and workout templates. A random data key encrypts each complete shared snapshot with AES-GCM. The data key is separately encrypted with keys derived from the passphrase and a random recovery code using PBKDF2-SHA-256. `src/data/session.ts` serializes encrypted local draft writes and coordinates explicit saves. `src/data/github.ts` reads and writes the single current encrypted file through GitHub's contents API and supplies its last-seen SHA to prevent stale updates. A conflict loads the shared snapshot and discards the older draft. Git history is not used.

The access token and data key are encrypted in the local draft, not embedded in the application or sent to the data repository. A passphrase or recovery code is required each time the app is opened. Encryption protects stored snapshots from the repository provider; the app code still runs with access to your unlocked data, so the site host and its deployed code must be trusted. The storage and cryptographic implementation has not been independently security audited.
