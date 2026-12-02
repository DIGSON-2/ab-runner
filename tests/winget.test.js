const { buildWingetManifests, wingetFileNames } = require('../src/shared/winget');

const sha = 'a'.repeat(64);

describe('buildWingetManifests', () => {
  test('builds version, locale and installer manifests', () => {
    const manifests = buildWingetManifests({
      version: 'v1.2.3',
      installerUrl: 'https://github.com/DIGSON-2/ab-runner/releases/download/v1.2.3/AB-Runner-Setup-1.2.3.exe',
      sha256: sha,
    });
    expect(manifests.version).toMatchObject({
      PackageIdentifier: 'DIGSON-2.ABRunner',
      PackageVersion: '1.2.3',
      ManifestType: 'version',
      ManifestVersion: '1.6.0',
    });
    expect(manifests.locale.PackageLocale).toBe('en-US');
    expect(manifests.locale.License).toBe('ISC');
    expect(manifests.installer).toMatchObject({
      Architecture: 'x64',
      InstallerType: 'nsis',
      Scope: 'user',
      InstallerUrl: 'https://github.com/DIGSON-2/ab-runner/releases/download/v1.2.3/AB-Runner-Setup-1.2.3.exe',
      InstallerSha256: sha.toUpperCase(),
      InstallerSwitches: { Silent: '/S', SilentWithProgress: '/S' },
    });
  });

  test('rejects missing version, URL and invalid hash', () => {
    expect(() => buildWingetManifests({ installUrl: 'x' })).toThrow('version');
    expect(() => buildWingetManifests({ version: '1.0.0', sha256: sha })).toThrow('installerUrl');
    expect(() => buildWingetManifests({ version: '1.0.0', installerUrl: 'url', sha256: 'abc' })).toThrow('sha256');
  });
});

describe('wingetFileNames', () => {
  test('uses the package identifier as the file prefix', () => {
    expect(wingetFileNames('DIGSON-2.ABRunner')).toEqual({
      version: 'DIGSON-2.ABRunner.yaml',
      locale: 'DIGSON-2.ABRunner.locale.en-US.yaml',
      installer: 'DIGSON-2.ABRunner.installer.yaml',
    });
  });
});
