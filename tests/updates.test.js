const { selectRelease } = require('../src/shared/updates');

describe('selectRelease', () => {
  test('returns the latest release object for the stable channel', () => {
    const release = { tag_name: 'v1.2.0', draft: false };
    expect(selectRelease(release, 'latest')).toBe(release);
  });

  test('ignores drafts on the stable channel', () => {
    expect(selectRelease({ tag_name: 'v1.2.0', draft: true }, 'latest')).toBe(null);
  });

  test('picks the first non-draft release (including prerelease) for beta', () => {
    const beta = { tag_name: 'v1.3.0-beta.1', prerelease: true, draft: false };
    const data = [{ tag_name: 'v1.4.0', draft: true }, beta, { tag_name: 'v1.2.0' }];
    expect(selectRelease(data, 'beta')).toBe(beta);
  });

  test('returns null for malformed beta data', () => {
    expect(selectRelease({ tag_name: 'v1.0.0' }, 'beta')).toBe(null);
    expect(selectRelease([], 'beta')).toBe(null);
    expect(selectRelease(null, 'latest')).toBe(null);
  });
});
