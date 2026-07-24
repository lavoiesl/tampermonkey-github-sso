import { SETTINGS_SSO_URL } from './url-matching.js';

export const RETRY_ATTEMPTS = 10;
export const RETRY_INTERVAL_MS = 250;

/**
 * Build the navigation URL for an org's SSO confirmation page.
 * @param {string} slug - Organization slug
 * @returns {string} Full URL
 */
export function ssoUrlForOrg(slug) {
  return `https://github.com/orgs/${slug}/sso?return_to=%2Fsettings%2Fsso`;
}

/**
 * Start a new SSO sign-in run.
 * Creates initial state with queue, saves cookie, navigates to first org.
 *
 * @param {string[]} orgs - Array of org slugs to sign in
 * @param {object} deps - Injected dependencies
 * @param {(state: object) => void} deps.saveState - Persists state to cookie
 * @param {(url: string) => void} deps.navigate - Sets window.location.href
 * @param {string|null} [returnTo=null] - URL to return to after completing the run
 */
export function startRun(orgs, { saveState, navigate }, returnTo = null) {
  const state = {
    isRunning: true,
    queue: orgs.slice(1),
    completed: [],
    skipped: [],
    currentOrg: orgs[0],
    returnTo,
  };
  saveState(state);
  navigate(ssoUrlForOrg(orgs[0]));
}

/**
 * Resume processing after returning to the settings page.
 * Moves currentOrg to completed, then processes next org or finishes.
 *
 * @param {object} state - Current runtime state
 * @param {object} deps - Injected dependencies
 * @param {(state: object) => void} deps.saveState - Persists state to cookie
 * @param {() => void} deps.clearState - Deletes the state cookie
 * @param {(url: string) => void} deps.navigate - Sets window.location.href
 */
export function resumeFromSettings(state, { saveState, clearState, navigate }) {
  const completed = [...state.completed, state.currentOrg];

  if (state.queue.length === 0) {
    finishRun(
      { ...state, completed, currentOrg: null },
      { clearState, navigate },
    );
    return;
  }

  const [nextOrg, ...remainingQueue] = state.queue;
  const newState = {
    ...state,
    completed,
    queue: remainingQueue,
    currentOrg: nextOrg,
  };
  saveState(newState);
  navigate(ssoUrlForOrg(nextOrg));
}

/**
 * Handle the SSO confirmation page: save state, retry clicking submit.
 * On exhaustion, mark org as skipped and navigate back to settings.
 *
 * @param {object} state - Current runtime state
 * @param {object} deps - Injected dependencies
 * @param {(state: object) => void} deps.saveState - Persists state to cookie
 * @param {() => void} deps.clearState - Deletes the state cookie
 * @param {(url: string) => void} deps.navigate - Sets window.location.href
 * @param {() => boolean} deps.clickSubmitButton - Attempts to click submit, returns success
 * @param {(fn, attempts, interval, onExhausted) => void} deps.retry - Retry utility
 */
export function handleConfirmationPage(
  state,
  { saveState, clearState, navigate, clickSubmitButton, retry },
) {
  saveState(state);

  const onExhausted = () => {
    console.warn(
      'GitHub SSO: Skipped ' +
        state.currentOrg +
        ' — submit button not found after retries',
    );
    const skipped = [...state.skipped, state.currentOrg];

    if (state.queue.length === 0) {
      finishRun(
        { ...state, skipped, currentOrg: null },
        { clearState, navigate },
      );
      return;
    }

    const newState = {
      ...state,
      skipped,
      currentOrg: null,
    };
    saveState(newState);
    navigate(SETTINGS_SSO_URL);
  };

  retry(clickSubmitButton, RETRY_ATTEMPTS, RETRY_INTERVAL_MS, onExhausted);
}

/**
 * Finish the run: log completion summary, clear state, and navigate to returnTo.
 *
 * @param {object} state - Final runtime state
 * @param {object} deps - Injected dependencies
 * @param {() => void} deps.clearState - Deletes the state cookie
 * @param {(url: string) => void} deps.navigate - Sets window.location.href
 */
export function finishRun(state, { clearState, navigate }) {
  const completedCount = state.completed.length;
  const skippedCount = state.skipped.length;
  const completedList = state.completed.join(', ');
  const skippedList = state.skipped.join(', ');

  let message = `GitHub SSO: Complete — ${completedCount} signed in`;
  if (completedCount > 0) {
    message += ` (${completedList})`;
  }
  message += `, ${skippedCount} skipped`;
  if (skippedCount > 0) {
    message += ` (${skippedList})`;
  }

  console.log(message);
  clearState();

  const destination = state.returnTo || SETTINGS_SSO_URL;
  navigate(destination);
}
