# Data, privacy, and sync

## Storage and privacy

- The user provides the details of an existing private GitHub repository. The app treats the repository as a dumb store.
- Encrypt data on the device before uploading it, so the storage provider cannot read its contents. The repository's current file contains all data needed by the app.
- Previous Git commits may accumulate, but the app must not rely on Git history. The user may truncate it independently. GitHub can still observe metadata such as activity and file sizes.
- A passphrase and recovery key are acceptable for unlocking and recovering access; the exact design remains to be decided.
- Desktop setup can display a sensitive QR code to transfer the repository credentials and the information needed to unlock data to the phone. The user provides the repository details; automatic repository creation is not required.

## Snapshots and drafts

- Each explicit Save commits a complete encrypted snapshot. A save can happen at any time, including during an in-progress workout.
- A successful save must leave a complete readable snapshot; an interrupted or failed save must leave the previous complete snapshot intact. Never expose a partially written snapshot as current.
- Keep an encrypted local draft on each device so unsaved work survives closing the app. Show the last locally available data if GitHub is unavailable.
- If Save fails or the device is offline, keep the draft for a later manual retry. Automatic retry is not required.
- Check for a newer shared snapshot when the app opens. If one exists, automatically discard an older local draft and load the shared snapshot, without a conflict prompt.
- Normal use is to finish on one device before switching to the other. Even so, saving must detect an intervening remote change and avoid overwriting it; the newer shared snapshot takes priority and the older draft is discarded.

## Implementation details to resolve

- Choose established encryption and key-management mechanisms, and define recovery, credential storage, QR pairing, and authentication details.
- Verify the GitHub write operation can enforce atomic complete snapshots and detect intervening changes. Git history is not part of the application's recovery or sync logic.
- Define how an app opening without connectivity reconciles a local draft once connectivity returns, consistently with the shared-snapshot priority above.
- Resolve remaining technology choices; see [TECHNOLOGY.md](TECHNOLOGY.md).
