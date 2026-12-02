// Builds winget-pkgs manifests for the NSIS installer. Pure data builder so
// version/URL/SHA handling can be unit tested; scripts/generate-winget.js
// writes them next to the built installer.

function buildWingetManifests(options = {}) {
  const version = String(options.version || '').replace(/^v/i, '');
  if (!version) throw new Error('version is required');
  const installerUrl = String(options.installerUrl || '');
  if (!installerUrl) throw new Error('installerUrl is required');
  const sha256 = String(options.sha256 || '').toUpperCase();
  if (!/^[A-F0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 hex characters');
  const packageIdentifier = options.packageIdentifier || 'DIGSON-2.ABRunner';
  const publisher = options.publisher || 'DIGSON-2';
  const packageName = options.packageName || 'AB Runner';

  const versionManifest = {
    PackageIdentifier: packageIdentifier,
    PackageVersion: version,
    DefaultLocale: 'en-US',
    ManifestType: 'version',
    ManifestVersion: '1.6.0',
  };

  const localeManifest = {
    PackageIdentifier: packageIdentifier,
    PackageVersion: version,
    PackageLocale: 'en-US',
    Publisher: publisher,
    PublisherUrl: 'https://github.com/DIGSON-2/ab-runner',
    PublisherSupportUrl: 'https://github.com/DIGSON-2/ab-runner/issues',
    PackageName: packageName,
    PackageUrl: 'https://github.com/DIGSON-2/ab-runner',
    License: 'ISC',
    ShortDescription: 'Desktop HTTP runner with collections, environments and Runner data.',
    Tags: ['http', 'api', 'rest', 'runner', 'postman-alternative'],
    ManifestType: 'locale',
    ManifestVersion: '1.6.0',
  };

  const installerManifest = {
    PackageIdentifier: packageIdentifier,
    PackageVersion: version,
    Architecture: 'x64',
    InstallerType: 'nsis',
    Scope: 'user',
    InstallerUrl: installerUrl,
    InstallerSha256: sha256,
    InstallerSwitches: {
      Silent: '/S',
      SilentWithProgress: '/S',
    },
    ManifestType: 'installer',
    ManifestVersion: '1.6.0',
  };

  return { version: versionManifest, locale: localeManifest, installer: installerManifest };
}

function wingetFileNames(packageIdentifier = 'DIGSON-2.ABRunner') {
  return {
    version: `${packageIdentifier}.yaml`,
    locale: `${packageIdentifier}.locale.en-US.yaml`,
    installer: `${packageIdentifier}.installer.yaml`,
  };
}

module.exports = { buildWingetManifests, wingetFileNames };
