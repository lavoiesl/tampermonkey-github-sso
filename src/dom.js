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
    return false;
  }

  // Avoid double-injection
  if (heading.querySelector('[data-auto-sso-trigger]')) return true;

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-sm';
  button.textContent = 'SSO sign in all';
  button.style.marginLeft = '8px';
  button.setAttribute('data-auto-sso-trigger', 'true');
  button.addEventListener('click', onClick);

  heading.appendChild(button);
  return true;
}

/**
 * Observe the DOM for the SSO settings heading and inject the trigger button whenever it appears.
 * Uses a MutationObserver to handle late rendering and React re-renders.
 *
 * @param {() => void} onClick - Click handler to attach to the button
 * @param {Document} [doc=document] - The document to query
 */
export function observeTriggerButton(onClick, doc) {
  if (!doc) doc = document;

  // Try immediately
  if (injectTriggerButton(onClick, doc)) return;

  // Watch for DOM changes that may introduce the heading
  const observer = new MutationObserver(() => {
    if (injectTriggerButton(onClick, doc)) {
      observer.disconnect();
    }
  });

  observer.observe(doc.body, { childList: true, subtree: true });
}

/**
 * Inject an "Auto SSO" button into the global SSO banner (data-testid="global-sso-banner").
 * The button is styled to match the existing action button but with a
 * distinct blue color for differentiation.
 *
 * Handles both single-org (anchor link) and multi-org (dropdown button) banner layouts.
 *
 * @param {() => void} onClick - Click handler to attach to the button
 * @param {Document} [doc=document] - The document to query (allows jsdom injection for tests)
 * @returns {boolean} True if button was injected, false if banner not found
 */
export function injectBannerButton(onClick, doc) {
  if (!doc) doc = document;
  const banner = doc.querySelector('[data-testid="global-sso-banner"]');
  if (!banner) return false;

  // Avoid double-injection
  if (banner.querySelector('[data-auto-sso]')) return true;

  // Find the actions container — present in both single and multi-org layouts
  const actionsContainer = banner.querySelector(
    '.prc-Banner-BannerActionsContainer-PdBu1',
  );
  if (!actionsContainer) return false;

  // Find an existing button/link to clone for consistent styling
  const existingBtn =
    actionsContainer.querySelector('a[href*="/sso"]') ||
    actionsContainer.querySelector('button.prc-Button-ButtonBase-9n-Xk');
  if (!existingBtn) return false;

  const autoSsoBtn = existingBtn.cloneNode(true);

  // Convert to a plain anchor to avoid dropdown behavior from cloned buttons
  const wrapper = doc.createElement('a');
  wrapper.href = '#';
  wrapper.setAttribute('data-auto-sso', 'true');
  wrapper.className = existingBtn.className;
  wrapper.style.cssText =
    'background-color: #1f6feb; border-color: #1f6feb; color: #ffffff; text-decoration: none;';

  // Reuse the inner label structure
  const labelSource = autoSsoBtn.querySelector('[data-component="text"]');
  if (labelSource) {
    // Rebuild just the content span, drop trailing icons (dropdown arrow)
    const content = doc.createElement('span');
    content.setAttribute('data-component', 'buttonContent');
    content.setAttribute('data-align', 'center');
    content.className =
      autoSsoBtn.querySelector('[data-component="buttonContent"]')?.className ||
      '';
    const label = doc.createElement('span');
    label.setAttribute('data-component', 'text');
    label.className = labelSource.className;
    label.textContent = 'Auto SSO';
    content.appendChild(label);
    wrapper.appendChild(content);
  } else {
    wrapper.textContent = 'Auto SSO';
  }

  wrapper.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });

  actionsContainer.appendChild(wrapper);
  return true;
}

/**
 * Observe the DOM for the SSO banner and inject the Auto SSO button whenever it appears.
 * Uses a MutationObserver to handle React re-renders and Turbo soft navigations
 * that replace the banner element.
 *
 * @param {() => void} onClick - Click handler to attach to the button
 * @param {Document} [doc=document] - The document to query
 */
export function observeBanner(onClick, doc) {
  if (!doc) doc = document;

  // Try immediately
  injectBannerButton(onClick, doc);

  // Watch for DOM changes that may (re-)introduce the banner
  const observer = new MutationObserver(() => {
    injectBannerButton(onClick, doc);
  });

  observer.observe(doc.body, { childList: true, subtree: true });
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
