// Pure helpers for update-channel release selection.

function selectRelease(data, channel = 'latest') {
  if (channel === 'beta') {
    if (!Array.isArray(data)) return null;
    return data.find((release) => release && !release.draft && release.tag_name) || null;
  }
  if (!data || Array.isArray(data) || typeof data !== 'object') return null;
  return data.draft ? null : data;
}

module.exports = { selectRelease };
