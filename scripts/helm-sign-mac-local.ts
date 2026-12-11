// oxlint-disable effecttsgo/node-builtin-import -- an electron-builder hook, run outside Effect.
import * as NodeChildProcess from "node:child_process";
import * as NodePath from "node:path";

// Helm fork: an afterPack hook that signs Helm.app with the developer's own Apple Development
// certificate (HELM_MAC_SIGN_IDENTITY), since electron-builder only picks Developer ID ones. Not
// notarized. A stable signature keeps "Always Allow" for Helm's keychain item across rebuilds.
export default async function signHelmLocally(context: {
  readonly electronPlatformName: string;
  readonly appOutDir: string;
  readonly packager: { readonly appInfo: { readonly productFilename: string } };
}): Promise<void> {
  const identity = process.env.HELM_MAC_SIGN_IDENTITY?.trim();
  if (!identity || context.electronPlatformName !== "darwin") return;
  const appPath = NodePath.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
  );
  NodeChildProcess.execFileSync(
    "codesign",
    ["--force", "--deep", "--timestamp=none", "--sign", identity, appPath],
    { stdio: "inherit" },
  );
  NodeChildProcess.execFileSync("codesign", ["--verify", "--deep", "--strict", appPath], {
    stdio: "inherit",
  });
}
