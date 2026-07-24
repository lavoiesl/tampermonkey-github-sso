export const SETTINGS_SSO_URL = 'https://github.com/settings/sso';

export function isSettingsSsoPage(url) {
  return url === SETTINGS_SSO_URL || url === `${SETTINGS_SSO_URL}/`;
}

export function isSsoConfirmationPage(url) {
  return /^https:\/\/github\.com\/orgs\/[^/]+\/sso/.test(url);
}

/**
 * Returns true if the current page is any GitHub page (where the SSO banner may appear).
 * Excludes the settings/sso page and org SSO confirmation pages (handled separately).
 */
export function isGitHubPage(url) {
  return (
    url.startsWith('https://github.com/') &&
    !isSettingsSsoPage(url) &&
    !isSsoConfirmationPage(url)
  );
}
