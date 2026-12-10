import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import type * as ServerConfig from "../config.ts";

// Helm fork: kept apart from screenRemoteRoute.ts, whose auth import would make ServerEnvironment
// import itself back through EnvironmentAuth.
/** The helper next to the bundled resource monitor, or the dev build in `native/`. */
export const resolveHelmScreenPath = Effect.fn("helm.screenRemote.resolvePath")(function* (
  config: ServerConfig.ServerConfig["Service"],
) {
  if ((yield* HostProcess.Platform) !== "darwin") return undefined;
  const environment = yield* HostProcess.Environment;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const candidates = [
    environment.HELM_SCREEN_PATH,
    config.resourceMonitorPath &&
      path.join(path.dirname(config.resourceMonitorPath), "helm-screen"),
    path.resolve(import.meta.dirname, "../../../../native/helm-screen/build/helm-screen"),
    path.resolve(import.meta.dirname, "../../../native/helm-screen/build/helm-screen"),
  ];
  for (const candidate of candidates) {
    if (candidate && (yield* fs.exists(candidate).pipe(Effect.orElseSucceed(() => false)))) {
      return candidate;
    }
  }
  return undefined;
});
