/**
 * What Android and iOS read to let an invitation link open the installed app.
 * Both stay unpublished (null) until their signing identity is configured.
 */
export const ANDROID_PACKAGE = "com.forhu.foxpassport";
// The iOS project's bundle identifier, which differs from the Android package.
export const IOS_BUNDLE_ID = "com.foxpassport.app";

/** `fingerprints` is a comma-separated list of SHA-256 certificate fingerprints. */
export function assetLinks(fingerprints: string | undefined) {
  const list = (fingerprints ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value));
  if (list.length === 0) return null;
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: ANDROID_PACKAGE,
        sha256_cert_fingerprints: list,
      },
    },
  ];
}

export function appleAppSiteAssociation(teamId: string | undefined) {
  const team = teamId?.trim();
  if (!team || !/^[A-Z0-9]{10}$/.test(team)) return null;
  return {
    applinks: {
      details: [
        { appIDs: [`${team}.${IOS_BUNDLE_ID}`], components: [{ "/": "/invite/*" }] },
      ],
    },
  };
}
