const COOKIE_KEY = 'gh-auto-sso';
const COOKIE_DURATION_MS = 180000; // 3 minutes

const DEFAULT_STATE = {
  isRunning: false,
  queue: [],
  completed: [],
  skipped: [],
  currentOrg: null,
  returnTo: null,
};

function loadState() {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [key, ...rest] = cookie.trim().split('=');
    if (key === COOKIE_KEY) {
      try {
        return JSON.parse(decodeURIComponent(rest.join('=')));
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

export { COOKIE_KEY, clearState, DEFAULT_STATE, loadState, saveState };
