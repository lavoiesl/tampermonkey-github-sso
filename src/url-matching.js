export const SETTINGS_SSO_URL = 'https://github.com/settings/sso';

export function isSettingsSsoPage(url) {
  return url === SETTINGS_SSO_URL || url === `${SETTINGS_SSO_URL}/`;
}

export function isSsoConfirmationPage(url) {
  return /^https:\/\/github\.com\/orgs\/[^/]+\/sso/.test(url);
}
