/**
 * Config plugin: signs release builds with your own upload key and trims the
 * APK to real-phone CPU architectures.
 *
 * Signing is read at build time from android/keystore.properties (written by
 * scripts/build-apk.sh from environment variables). Nothing secret is ever
 * stored in git. Without that file, release builds fall back to debug signing
 * so `expo run:android --variant release` still works on a dev machine.
 */
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

const MARKER = '// @mealdirect release-signing';

function addSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  const loader = `
${MARKER}
def mdKeystoreProps = new Properties()
def mdKeystoreFile = rootProject.file('keystore.properties')
if (mdKeystoreFile.exists()) {
    mdKeystoreFile.withInputStream { mdKeystoreProps.load(it) }
}
`;
  gradle = gradle.replace(/^android\s*\{/m, `${loader}\nandroid {`);

  gradle = gradle.replace(
    /signingConfigs\s*\{/,
    `signingConfigs {
        release {
            if (mdKeystoreFile.exists()) {
                storeFile file(mdKeystoreProps['storeFile'])
                storePassword mdKeystoreProps['storePassword']
                keyAlias mdKeystoreProps['keyAlias']
                keyPassword mdKeystoreProps['keyPassword']
            }
        }`,
  );

  // Point the release build type at the release config when a key exists.
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    `$1signingConfig mdKeystoreFile.exists() ? signingConfigs.release : signingConfigs.debug`,
  );
  return gradle;
}

module.exports = function withReleaseSigning(config) {
  config = withAppBuildGradle(config, (c) => {
    c.modResults.contents = addSigning(c.modResults.contents);
    return c;
  });
  config = withGradleProperties(config, (c) => {
    const props = c.modResults.filter((p) => !(p.type === 'property' && p.key === 'reactNativeArchitectures'));
    props.push({ type: 'property', key: 'reactNativeArchitectures', value: 'armeabi-v7a,arm64-v8a' });
    c.modResults = props;
    return c;
  });
  return config;
};
