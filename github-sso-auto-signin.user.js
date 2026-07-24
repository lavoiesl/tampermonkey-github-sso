// ==UserScript==
// @name         GitHub SSO Auto Sign-In
// @namespace    https://github.com/lavoiesl/tampermonkey-github-sso
// @version      1.0
// @description  Automates SSO sign-in for all pending organizations from /settings/sso
// @author       lavoiesl
// @match        https://github.com/settings/sso
// @match        https://github.com/orgs/*/sso*
// @grant        none
// ==/UserScript==
(() => {
  // src/dom.js
  function getPendingOrgs(doc) {
    if (!doc) doc = document;
    const rows = doc.querySelectorAll('[data-testid^="sso-org-row"]');
    const slugs = [];
    for (const row of rows) {
      const link = row.querySelector('a[href^="/orgs/"][href*="/sso?"]');
      if (link) {
        const match = link.getAttribute("href").match(/\/orgs\/([^/]+)\/sso/);
        if (match) {
          slugs.push(match[1]);
        }
      }
    }
    return slugs;
  }
  function injectTriggerButton(onClick, doc) {
    if (!doc) doc = document;
    const heading = doc.querySelector(
      "h2.SsoOrgsSettingsList-module__heading__sL_zX"
    );
    if (!heading) {
      console.warn(
        "GitHub SSO: Cannot inject button — expected DOM structure not found"
      );
      return false;
    }
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm";
    button.textContent = "SSO sign in all";
    button.style.marginLeft = "8px";
    button.addEventListener("click", onClick);
    heading.appendChild(button);
    return true;
  }
  function clickSubmitButton(doc) {
    if (!doc) doc = document;
    const btn = doc.querySelector("button[type=submit]");
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }

  // src/url-matching.js
  var SETTINGS_SSO_URL = "https://github.com/settings/sso";
  function isSettingsSsoPage(url) {
    return url === SETTINGS_SSO_URL || url === `${SETTINGS_SSO_URL}/`;
  }
  function isSsoConfirmationPage(url) {
    return /^https:\/\/github\.com\/orgs\/[^/]+\/sso/.test(url);
  }

  // src/flow.js
  var RETRY_ATTEMPTS = 10;
  var RETRY_INTERVAL_MS = 250;
  function ssoUrlForOrg(slug) {
    return `https://github.com/orgs/${slug}/sso?return_to=%2Fsettings%2Fsso`;
  }
  function startRun(orgs, { saveState: saveState2, navigate }) {
    const state = {
      isRunning: true,
      queue: orgs.slice(1),
      completed: [],
      skipped: [],
      currentOrg: orgs[0]
    };
    saveState2(state);
    navigate(ssoUrlForOrg(orgs[0]));
  }
  function resumeFromSettings(state, { saveState: saveState2, clearState: clearState2, navigate }) {
    const completed = [...state.completed, state.currentOrg];
    if (state.queue.length === 0) {
      finishRun({ ...state, completed, currentOrg: null }, { clearState: clearState2 });
      return;
    }
    const [nextOrg, ...remainingQueue] = state.queue;
    const newState = {
      ...state,
      completed,
      queue: remainingQueue,
      currentOrg: nextOrg
    };
    saveState2(newState);
    navigate(ssoUrlForOrg(nextOrg));
  }
  function handleConfirmationPage(state, { saveState: saveState2, clearState: clearState2, navigate, clickSubmitButton: clickSubmitButton2, retry: retry2 }) {
    saveState2(state);
    const onExhausted = () => {
      console.warn(
        "GitHub SSO: Skipped " + state.currentOrg + " — submit button not found after retries"
      );
      const skipped = [...state.skipped, state.currentOrg];
      if (state.queue.length === 0) {
        finishRun({ ...state, skipped, currentOrg: null }, { clearState: clearState2 });
        return;
      }
      const newState = {
        ...state,
        skipped,
        currentOrg: null
      };
      saveState2(newState);
      navigate(SETTINGS_SSO_URL);
    };
    retry2(clickSubmitButton2, RETRY_ATTEMPTS, RETRY_INTERVAL_MS, onExhausted);
  }
  function finishRun(state, { clearState: clearState2 }) {
    const completedCount = state.completed.length;
    const skippedCount = state.skipped.length;
    const completedList = state.completed.join(", ");
    const skippedList = state.skipped.join(", ");
    let message = `GitHub SSO: Complete — ${completedCount} signed in`;
    if (completedCount > 0) {
      message += ` (${completedList})`;
    }
    message += `, ${skippedCount} skipped`;
    if (skippedCount > 0) {
      message += ` (${skippedList})`;
    }
    console.log(message);
    clearState2();
  }

  // src/retry.js
  function retry(fn, attemptsLeft, intervalMs, onExhausted) {
    if (fn()) return;
    if (attemptsLeft <= 1) {
      onExhausted();
      return;
    }
    setTimeout(
      () => retry(fn, attemptsLeft - 1, intervalMs, onExhausted),
      intervalMs
    );
  }

  // src/state.js
  var COOKIE_KEY = "gh-auto-sso";
  var COOKIE_DURATION_MS = 18e4;
  var DEFAULT_STATE = {
    isRunning: false,
    queue: [],
    completed: [],
    skipped: [],
    currentOrg: null
  };
  function loadState() {
    const cookies = document.cookie.split(";");
    for (const cookie of cookies) {
      const [key, ...rest] = cookie.trim().split("=");
      if (key === COOKIE_KEY) {
        try {
          return JSON.parse(decodeURIComponent(rest.join("=")));
        } catch {
          return { ...DEFAULT_STATE };
        }
      }
    }
    return { ...DEFAULT_STATE };
  }
  function saveState(state) {
    const expires = new Date(Date.now() + COOKIE_DURATION_MS).toUTCString();
    const value = encodeURIComponent(JSON.stringify(state));
    document.cookie = `${COOKIE_KEY}=${value}; expires=${expires}; path=/`;
  }
  function clearState() {
    document.cookie = `${COOKIE_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
  }

  // src/main.js
  function main() {
    const state = loadState();
    const url = window.location.href;
    const navigate = (href) => {
      window.location.href = href;
    };
    const deps = { saveState, clearState, navigate, clickSubmitButton, retry };
    if (isSettingsSsoPage(url)) {
      if (state.isRunning) {
        resumeFromSettings(state, deps);
      } else {
        const orgs = getPendingOrgs();
        if (orgs.length > 0) {
          injectTriggerButton(() => {
            const currentOrgs = getPendingOrgs();
            if (currentOrgs.length === 0) {
              console.log("GitHub SSO: No organizations require sign-in");
              return;
            }
            startRun(currentOrgs, deps);
          });
        }
      }
    } else if (isSsoConfirmationPage(url)) {
      if (state.isRunning) {
        handleConfirmationPage(state, deps);
      }
    }
  }
  main();
})();
