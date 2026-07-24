import {
  clickSubmitButton,
  getPendingOrgs,
  observeBanner,
  observeTriggerButton,
} from './dom.js';
import {
  handleConfirmationPage,
  resumeFromSettings,
  startRun,
} from './flow.js';
import { retry } from './retry.js';
import { clearState, loadState, saveState } from './state.js';
import {
  isGitHubPage,
  isSettingsSsoPage,
  isSsoConfirmationPage,
  SETTINGS_SSO_URL,
} from './url-matching.js';

/**
 * Entry point: route based on current URL and persisted state.
 */
export function main() {
  const state = loadState();
  const url = window.location.href;

  const navigate = (href) => {
    window.location.href = href;
  };
  const deps = { saveState, clearState, navigate, clickSubmitButton, retry };

  if (isSettingsSsoPage(url)) {
    if (state.isRunning) {
      if (state.currentOrg) {
        // Returning from a successful SSO confirmation — advance the queue
        resumeFromSettings(state, deps);
      } else {
        // Arrived from the banner button — auto-start with all pending orgs
        const orgs = getPendingOrgs();
        if (orgs.length === 0) {
          console.log('GitHub SSO: No organizations require sign-in');
          clearState();
          navigate(state.returnTo || SETTINGS_SSO_URL);
          return;
        }
        startRun(orgs, deps, state.returnTo);
      }
    } else {
      observeTriggerButton(() => {
        const currentOrgs = getPendingOrgs();
        if (currentOrgs.length === 0) {
          console.log('GitHub SSO: No organizations require sign-in');
          return;
        }
        startRun(currentOrgs, deps);
      });
    }
  } else if (isSsoConfirmationPage(url)) {
    if (state.isRunning) {
      handleConfirmationPage(state, deps);
    }
    // else: no action — user navigated here manually
  } else if (isGitHubPage(url)) {
    // Any GitHub page showing the global SSO banner
    observeBanner(() => {
      // Save state so that when the settings page loads, it auto-starts and knows where to return
      saveState({
        isRunning: true,
        queue: [],
        completed: [],
        skipped: [],
        currentOrg: null,
        returnTo: url,
      });
      navigate(SETTINGS_SSO_URL);
    });
  }
}

main();
