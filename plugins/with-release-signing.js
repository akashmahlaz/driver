// Signs Android release builds with the Muvx Driver upload key instead of the
// shared debug key. The key and its passwords never live in the repo: they are
// read from Gradle properties (~/.gradle/gradle.properties on the build machine):
//   MUVX_UPLOAD_STORE_FILE, MUVX_UPLOAD_KEY_ALIAS,
//   MUVX_UPLOAD_STORE_PASSWORD, MUVX_UPLOAD_KEY_PASSWORD
// Without them a release build comes out unsigned instead of quietly using the
// debug key, because an APK signed with another key can't update the installed
// app. Debug builds are unaffected.
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
        if (project.hasProperty('MUVX_UPLOAD_STORE_FILE')) {
            release {
                storeFile file(MUVX_UPLOAD_STORE_FILE)
                storePassword MUVX_UPLOAD_STORE_PASSWORD
                keyAlias MUVX_UPLOAD_KEY_ALIAS
                keyPassword MUVX_UPLOAD_KEY_PASSWORD
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes('MUVX_UPLOAD_STORE_FILE')) return cfg;

    // 1. Add a release signing config next to the debug one.
    src = src.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING}`);

    // 2. Point the release build type at it.
    src = src.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      // No key on this machine: build unsigned (can't be installed) rather than debug-signed.
      "$1signingConfig project.hasProperty('MUVX_UPLOAD_STORE_FILE') ? signingConfigs.release : null",
    );

    if (!src.includes('signingConfigs.release : null')) {
      throw new Error('with-release-signing: could not find the release buildType in android/app/build.gradle');
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
