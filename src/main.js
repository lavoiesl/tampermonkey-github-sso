import {
  clickSubmitButton,
  getPendingOrgs,
  injectTriggerButton,
} from './dom.js';
import {
  handleConfirmationPage,
  resumeFromSettings,
  startRun,
} from './flow.js';
import { retry } from './retry.js';
import { clearState, loadState, saveState } from './state.js';
import { isSettingsSsoPage, isSsoConfirmationPage } from './url-matching.js';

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
      resumeFromSettings(state, deps);
    } else {
      const orgs = getPendingOrgs();
      if (orgs.length > 0) {
        injectTriggerButton(() => {
          const currentOrgs = getPendingOrgs();
          if (currentOrgs.length === 0) {
            console.log('GitHub SSO: No organizations require sign-in');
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
    // else: no action — user navigated here manually
  }
}

main();
