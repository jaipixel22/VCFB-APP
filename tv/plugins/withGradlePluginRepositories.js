const { withSettingsGradle } = require("@expo/config-plugins");

const REPOSITORIES = `  repositories {
    google()
    mavenCentral()
    gradlePluginPortal()
  }
`;

module.exports = function withGradlePluginRepositories(config) {
  return withSettingsGradle(config, (configWithSettings) => {
    const settings = configWithSettings.modResults;
    if (settings.contents.includes("gradlePluginPortal()")) {
      return configWithSettings;
    }
    if (!/pluginManagement\s*\{/.test(settings.contents)) {
      return configWithSettings;
    }
    settings.contents = settings.contents.replace(
      /pluginManagement\s*\{/,
      (block) => `${block}\n${REPOSITORIES}`,
    );
    return configWithSettings;
  });
};
