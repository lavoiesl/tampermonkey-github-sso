import { describe, expect, it, vi } from 'vitest';
import {
  finishRun,
  handleConfirmationPage,
  resumeFromSettings,
  ssoUrlForOrg,
  startRun,
} from './flow.js';

describe('ssoUrlForOrg', () => {
  it('builds correct SSO URL for an org slug', () => {
    expect(ssoUrlForOrg('acme-corp')).toBe(
      'https://github.com/orgs/acme-corp/sso?return_to=%2Fsettings%2Fsso',
    );
  });
});

describe('startRun', () => {
  it('creates initial state and navigates to first org', () => {
    const saveState = vi.fn();
    const navigate = vi.fn();

    startRun(['org-a', 'org-b', 'org-c'], { saveState, navigate });

    expect(saveState).toHaveBeenCalledWith({
      isRunning: true,
      queue: ['org-b', 'org-c'],
      completed: [],
      skipped: [],
      currentOrg: 'org-a',
      returnTo: null,
    });
    expect(navigate).toHaveBeenCalledWith(
      'https://github.com/orgs/org-a/sso?return_to=%2Fsettings%2Fsso',
    );
  });

  it('handles single org (empty queue)', () => {
    const saveState = vi.fn();
    const navigate = vi.fn();

    startRun(['only-org'], { saveState, navigate });

    expect(saveState).toHaveBeenCalledWith({
      isRunning: true,
      queue: [],
      completed: [],
      skipped: [],
      currentOrg: 'only-org',
      returnTo: null,
    });
    expect(navigate).toHaveBeenCalledWith(
      'https://github.com/orgs/only-org/sso?return_to=%2Fsettings%2Fsso',
    );
  });
});

describe('resumeFromSettings', () => {
  it('moves currentOrg to completed and navigates to next org', () => {
    const saveState = vi.fn();
    const clearState = vi.fn();
    const navigate = vi.fn();

    const state = {
      isRunning: true,
      queue: ['org-b', 'org-c'],
      completed: [],
      skipped: [],
      currentOrg: 'org-a',
    };

    resumeFromSettings(state, { saveState, clearState, navigate });

    expect(saveState).toHaveBeenCalledWith({
      isRunning: true,
      queue: ['org-c'],
      completed: ['org-a'],
      skipped: [],
      currentOrg: 'org-b',
    });
    expect(navigate).toHaveBeenCalledWith(
      'https://github.com/orgs/org-b/sso?return_to=%2Fsettings%2Fsso',
    );
    expect(clearState).not.toHaveBeenCalled();
  });

  it('finishes run when queue is empty', () => {
    const saveState = vi.fn();
    const clearState = vi.fn();
    const navigate = vi.fn();
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const state = {
      isRunning: true,
      queue: [],
      completed: ['org-a'],
      skipped: [],
      currentOrg: 'org-b',
      returnTo: null,
    };

    resumeFromSettings(state, { saveState, clearState, navigate });

    expect(clearState).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('https://github.com/settings/sso');
    expect(consoleSpy).toHaveBeenCalledWith(
      'GitHub SSO: Complete — 2 signed in (org-a, org-b), 0 skipped',
    );

    consoleSpy.mockRestore();
  });
});

describe('handleConfirmationPage', () => {
  it('saves state and calls retry with clickSubmitButton', () => {
    const saveState = vi.fn();
    const clearState = vi.fn();
    const navigate = vi.fn();
    const clickSubmitButton = vi.fn().mockReturnValue(true);
    const retryFn = vi.fn();

    const state = {
      isRunning: true,
      queue: ['org-b'],
      completed: [],
      skipped: [],
      currentOrg: 'org-a',
    };

    handleConfirmationPage(state, {
      saveState,
      clearState,
      navigate,
      clickSubmitButton,
      retry: retryFn,
    });

    expect(saveState).toHaveBeenCalledWith(state);
    expect(retryFn).toHaveBeenCalledWith(
      clickSubmitButton,
      10,
      250,
      expect.any(Function),
    );
  });

  it('on exhaustion, marks org as skipped and navigates to settings', () => {
    const saveState = vi.fn();
    const clearState = vi.fn();
    const navigate = vi.fn();
    const clickSubmitButton = vi.fn();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const retryFn = vi.fn();

    const state = {
      isRunning: true,
      queue: ['org-b'],
      completed: [],
      skipped: [],
      currentOrg: 'org-a',
    };

    handleConfirmationPage(state, {
      saveState,
      clearState,
      navigate,
      clickSubmitButton,
      retry: retryFn,
    });

    // Get the onExhausted callback passed to retry
    const onExhausted = retryFn.mock.calls[0][3];
    onExhausted();

    expect(warnSpy).toHaveBeenCalledWith(
      'GitHub SSO: Skipped org-a — submit button not found after retries',
    );
    expect(saveState).toHaveBeenCalledTimes(2);
    expect(saveState).toHaveBeenLastCalledWith({
      isRunning: true,
      queue: ['org-b'],
      completed: [],
      skipped: ['org-a'],
      currentOrg: null,
    });
    expect(navigate).toHaveBeenCalledWith('https://github.com/settings/sso');

    warnSpy.mockRestore();
  });

  it('on exhaustion with empty queue, finishes run', () => {
    const saveState = vi.fn();
    const clearState = vi.fn();
    const navigate = vi.fn();
    const clickSubmitButton = vi.fn();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const retryFn = vi.fn();

    const state = {
      isRunning: true,
      queue: [],
      completed: ['org-b'],
      skipped: [],
      currentOrg: 'org-a',
    };

    handleConfirmationPage(state, {
      saveState,
      clearState,
      navigate,
      clickSubmitButton,
      retry: retryFn,
    });

    const onExhausted = retryFn.mock.calls[0][3];
    onExhausted();

    expect(clearState).toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith(
      'GitHub SSO: Complete — 1 signed in (org-b), 1 skipped (org-a)',
    );

    warnSpy.mockRestore();
    logSpy.mockRestore();
  });
});

describe('finishRun', () => {
  it('logs summary with completed and skipped orgs', () => {
    const clearState = vi.fn();
    const navigate = vi.fn();
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const state = {
      isRunning: true,
      queue: [],
      completed: ['org-a', 'org-b', 'org-c'],
      skipped: ['org-d'],
      currentOrg: null,
      returnTo: 'https://github.com/notifications',
    };

    finishRun(state, { clearState, navigate });

    expect(consoleSpy).toHaveBeenCalledWith(
      'GitHub SSO: Complete — 3 signed in (org-a, org-b, org-c), 1 skipped (org-d)',
    );
    expect(clearState).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('https://github.com/notifications');

    consoleSpy.mockRestore();
  });

  it('logs summary with zero completed', () => {
    const clearState = vi.fn();
    const navigate = vi.fn();
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const state = {
      isRunning: true,
      queue: [],
      completed: [],
      skipped: ['org-a'],
      currentOrg: null,
      returnTo: null,
    };

    finishRun(state, { clearState, navigate });

    expect(consoleSpy).toHaveBeenCalledWith(
      'GitHub SSO: Complete — 0 signed in, 1 skipped (org-a)',
    );
    expect(clearState).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('https://github.com/settings/sso');

    consoleSpy.mockRestore();
  });

  it('logs summary with zero skipped', () => {
    const clearState = vi.fn();
    const navigate = vi.fn();
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const state = {
      isRunning: true,
      queue: [],
      completed: ['org-a'],
      skipped: [],
      currentOrg: null,
      returnTo: null,
    };

    finishRun(state, { clearState, navigate });

    expect(consoleSpy).toHaveBeenCalledWith(
      'GitHub SSO: Complete — 1 signed in (org-a), 0 skipped',
    );
    expect(clearState).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('https://github.com/settings/sso');

    consoleSpy.mockRestore();
  });
});
