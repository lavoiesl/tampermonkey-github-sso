/**
 * Retry a function until it returns truthy or attempts are exhausted.
 *
 * @param {() => boolean} fn - Function to attempt. Stops if it returns truthy.
 * @param {number} attemptsLeft - Number of remaining attempts (including this one).
 * @param {number} intervalMs - Delay between attempts in milliseconds.
 * @param {() => void} onExhausted - Called when all attempts are exhausted without success.
 */
export function retry(fn, attemptsLeft, intervalMs, onExhausted) {
  if (fn()) return;
  if (attemptsLeft <= 1) {
    onExhausted();
    return;
  }
  setTimeout(
    () => retry(fn, attemptsLeft - 1, intervalMs, onExhausted),
    intervalMs,
  );
}
