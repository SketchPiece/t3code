import { useEffect } from "react";

import { startDraftSync } from "./draftSync";

// Helm fork: keeps unsent drafts shared with Helm Mobile (draftSync.ts). The server side of it
// runs with the connection (draftSyncConnection.ts); this pushes local edits while the app is up.
export function DraftSyncCoordinator() {
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- pushes local draft edits to the server while mounted.
  useEffect(() => startDraftSync(), []);
  return null;
}
