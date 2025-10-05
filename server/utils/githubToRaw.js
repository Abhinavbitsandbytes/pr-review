// server/utils/githubToRaw.js
function githubToRaw(url) {
  if (!url || typeof url !== 'string') return url;

  try {
    const parsed = new URL(url);
    // If already raw, return as-is
    if (parsed.hostname === 'raw.githubusercontent.com') return url;

    const parts = parsed.pathname.split('/').filter(Boolean); // remove empty items
    // Expect pattern: /user/repo/blob/branch/path/to/file
    const blobIndex = parts.indexOf('blob');
    if (blobIndex > -1 && parts.length > blobIndex + 2) {
      const user = parts[0];
      const repo = parts[1];
      const branch = parts[blobIndex + 1];
      const filePath = parts.slice(blobIndex + 2).join('/');
      return `https://raw.githubusercontent.com/${user}/${repo}/${branch}/${filePath}`;
    }

    // If pattern doesn't match, return original URL - it might already be raw or another host.
    return url;
  } catch (e) {
    // On parse error, return original
    return url;
  }
}

module.exports = { githubToRaw };
