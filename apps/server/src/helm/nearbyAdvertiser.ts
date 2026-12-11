import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import * as NodeOS from "node:os";

import { ServerConfig } from "../config.ts";
import { ServerEnvironment } from "../environment/ServerEnvironment.ts";
import { helmSettingChanges } from "./helmSettings.ts";

// Helm fork: the server announces itself on the local network over Bonjour, so
// Helm Mobile can tell when it sits on the same Wi-Fi as this Mac and offer its
// remote only then. Only presence is announced (the environment id in the TXT
// record); the phone keeps talking to the server over its usual connection.
export const HELM_NEARBY_SERVICE_TYPE = "_helm._tcp";

const DNS_SD = "/usr/bin/dns-sd";

export function nearbyRegistrationArgs(input: {
  readonly name: string;
  readonly port: number;
  readonly environmentId: string;
}): ReadonlyArray<string> {
  return [
    "-R",
    input.name,
    HELM_NEARBY_SERVICE_TYPE,
    "local",
    String(input.port),
    `environmentId=${input.environmentId}`,
  ];
}

export const nearbyAdvertiserLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    if ((yield* HostProcess.Platform) !== "darwin") return;
    const config = yield* ServerConfig;
    const environment = yield* ServerEnvironment;
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const environmentId = yield* environment.getEnvironmentId;
    const args = nearbyRegistrationArgs({
      name: `Helm on ${NodeOS.hostname().replace(/\.local$/, "")}`,
      port: config.port,
      environmentId,
    });
    // dns-sd keeps the registration while it runs; turning the setting off or shutting
    // down interrupts it, which kills the process.
    const advertise = Effect.gen(function* () {
      const child = yield* spawner.spawn(ChildProcess.make(DNS_SD, [...args]));
      yield* child.exitCode;
      return yield* Effect.fail("dns-sd exited");
    }).pipe(
      Effect.scoped,
      // oxlint-disable-next-line t3code/no-unbounded-retry -- advertises for as long as the setting is on; turning it off interrupts.
      Effect.retry(Schedule.spaced(Duration.seconds(30))),
      Effect.catchCause((cause) => Effect.logWarning("helm nearby advertising stopped", cause)),
    );
    const enabled = yield* helmSettingChanges("helmNearbyEnabled");
    yield* enabled.pipe(
      Stream.switchMap((on) => (on ? Stream.fromEffect(advertise) : Stream.empty)),
      Stream.runDrain,
      Effect.forkScoped,
    );
  }),
);
