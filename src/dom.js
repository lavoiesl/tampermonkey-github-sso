/**
 * DOM interaction module for GitHub SSO Auto Sign-In.
 */

/**
 * Scan the SSO settings page for organizations with pending sign-in links.
 * Returns an array of org slugs in DOM order.
 *
 * @param {Document} [doc=document] - The document to query (allows jsdom injection for tests)
 * @returns {string[]} Array of org slugs that have a pending SSO sign-in link
 */
export function getPendingOrgs(doc) {
  if (!doc) doc = document;
  const rows = doc.querySelectorAll('[data-testid^="sso-org-row"]');
  const slugs = [];
  for (const row of rows) {
    const link = row.querySelector('a[href^="/orgs/"][href*="/sso?"]');
    if (link) {
      const match = link.getAttribute('href').match(/\/orgs\/([^/]+)\/sso/);
      if (match) {
        slugs.push(match[1]);
      }
    }
  }
  return slugs;
}

/**
 * Inject a trigger button next to the section heading on the SSO settings page.
 * The button displays "SSO sign in all" and invokes the provided click handler.
 *
 * @param {() => void} onClick - Click handler to attach to the button
 * @param {Document} [doc=document] - The document to query (allows jsdom injection for tests)
 * @returns {boolean} True if button was injected, false if heading element not found
 */
export function injectTriggerButton(onClick, doc) {
  if (!doc) doc = document;
  const heading = doc.querySelector(
    'h2.SsoOrgsSettingsList-module__heading__sL_zX',
  );
  if (!heading) {
    console.warn(
      'GitHub SSO: Cannot inject button — expected DOM structure not found',
    );
    return false;
  }

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-sm';
  button.textContent = 'SSO sign in all';
  button.style.marginLeft = '8px';
  button.addEventListener('click', onClick);

  heading.appendChild(button);
  return true;
}

/**
 * Find and click the submit button on the SSO confirmation page.
 *
 * @param {Document} [doc=document] - The document to query (allows jsdom injection for tests)
 * @returns {boolean} True if button was found and clicked, false otherwise
 */
export function clickSubmitButton(doc) {
  if (!doc) doc = document;
  const btn = doc.querySelector('button[type=submit]');
  if (btn) {
    btn.click();
    return true;
  }
  return false;
}
