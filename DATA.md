# Data, privacy, and sync

## Storage and privacy

- The user provides the details of an existing private GitHub repository. The app treats the repository as a dumb store.
- Encrypt data on the device before uploading it, so the storage provider cannot read its contents. The repository's current file contains all data needed by the app.
- Previous Git commits may accumulate, but the app must not rely on Git history. The user may truncate it independently. GitHub can still observe metadata such as activity and file sizes.
- A passphrase and a randomly generated recovery code independently unlock the same data key. The recovery code is only useful for a shared snapshot after a successful save.
- Desktop setup can display a sensitive QR code to transfer the repository credentials and the information needed to unlock data to the phone. The user provides the repository details; automatic repository creation is not required.

## Snapshots and drafts

- Each explicit Save commits a complete encrypted snapshot. A save can happen at any time, including during an in-progress workout.
- A successful save must leave a complete readable snapshot; an interrupted or failed save must leave the previous complete snapshot intact. Never expose a partially written snapshot as current.
- Keep an encrypted local draft in IndexedDB on each device so unsaved work survives closing the app. Show the last locally available data if GitHub is unavailable. Browser storage can be evicted, so it is not a substitute for an explicit shared save.
- If Save fails or the device is offline, keep the draft for a later manual retry. Automatic retry is not required.
- Check for a newer shared snapshot when the app opens. If one exists, automatically discard an older local draft and load the shared snapshot, without a conflict prompt.
- Normal use is to finish on one device before switching to the other. Even so, saving must detect an intervening remote change and avoid overwriting it; the newer shared snapshot takes priority and the older draft is discarded.

## Implementation details to resolve

- The shared data key is wrapped separately under the passphrase and the recovery code using PBKDF2-SHA-256 and AES-GCM. Snapshot contents are encrypted under that data key with a fresh AES-GCM nonce. Credentials and the data key are encrypted in the local draft. The implementation needs independent security review.
- GitHub's Contents API accepts a complete replacement file and the last-seen file SHA; conflicting writes are rejected. For larger current files, the app can read the blob identified by the Contents API's SHA. It never uses commit history.
- If a device opens offline, it uses its local draft. When the user next saves, a conflicting shared revision takes priority and replaces the draft.
- Real-device iOS testing remains necessary for background timers, sound mixing, camera pairing, location, and installation.
