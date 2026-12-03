const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withDangerousMod } = require("@expo/config-plugins");

const LEANBACK_FEATURES = [
  { name: "android.software.leanback", required: "false" },
  { name: "android.hardware.touchscreen", required: "false" },
  { name: "android.hardware.gamepad", required: "false" },
];

function ensureFeature(manifest, feature) {
  manifest["uses-feature"] = manifest["uses-feature"] || [];
  const exists = manifest["uses-feature"].some(
    (item) => item.$ && item.$["android:name"] === feature.name,
  );
  if (exists) return;

  manifest["uses-feature"].push({
    $: {
      "android:name": feature.name,
      "android:required": feature.required,
    },
  });
}

function ensureLeanbackLauncher(activity) {
  const filters = activity["intent-filter"] || [];

  for (const filter of filters) {
    const actions = filter.action || [];
    const isMain = actions.some(
      (action) => action.$ && action.$["android:name"] === "android.intent.action.MAIN",
    );
    if (!isMain) continue;

    filter.category = filter.category || [];
    const hasLeanback = filter.category.some(
      (category) =>
        category.$ &&
        category.$["android:name"] === "android.intent.category.LEANBACK_LAUNCHER",
    );

    if (!hasLeanback) {
      filter.category.push({
        $: { "android:name": "android.intent.category.LEANBACK_LAUNCHER" },
      });
    }
  }
}

function withAndroidTvManifest(config) {
  return withAndroidManifest(config, (configWithManifest) => {
    const manifest = configWithManifest.modResults.manifest;
    const application = manifest.application && manifest.application[0];
    if (!application) return configWithManifest;

    application.$ = application.$ || {};
    application.$["android:usesCleartextTraffic"] = "true";

    const bannerSource = path.join(
      configWithManifest.modRequest.projectRoot,
      "assets",
      "tv-banner.png",
    );
    if (fs.existsSync(bannerSource)) {
      application.$["android:banner"] = "@drawable/tv_banner";
    }

    for (const feature of LEANBACK_FEATURES) {
      ensureFeature(manifest, feature);
    }

    const activities = application.activity || [];
    for (const activity of activities) {
      const name = activity.$ && activity.$["android:name"];
      if (!name || !name.endsWith("MainActivity")) continue;

      activity.$["android:screenOrientation"] = "landscape";
      ensureLeanbackLauncher(activity);
    }

    return configWithManifest;
  });
}

function withTvBannerAsset(config) {
  return withDangerousMod(config, [
    "android",
    async (configWithMods) => {
      const source = path.join(configWithMods.modRequest.projectRoot, "assets", "tv-banner.png");
      if (!fs.existsSync(source)) return configWithMods;

      const targetDir = path.join(
        configWithMods.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "drawable",
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.copyFileSync(source, path.join(targetDir, "tv_banner.png"));
      return configWithMods;
    },
  ]);
}

module.exports = function withAndroidTv(config) {
  config = withAndroidTvManifest(config);
  config = withTvBannerAsset(config);
  return config;
};
