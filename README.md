# GitHub SSO Auto Sign-In

A Tampermonkey userscript that automates SAML SSO sign-in for all your GitHub organizations in one click.

If you belong to multiple organizations that require SSO authentication, GitHub makes you sign in to each one individually from the [SSO settings page](https://github.com/settings/sso). This script adds an "SSO sign in all" button that handles the entire queue automatically.

![Demo](thumbnail.png)

## How it works

1. On any GitHub page, if a **global SSO banner** is displayed, the script injects an **"Auto SSO"** button directly into the banner. Clicking it navigates to the SSO settings page, automatically signs in to all pending organizations, and returns you to the original page.
2. On `github.com/settings/sso`, the script detects organizations with pending SSO sign-in and injects an **"SSO sign in all"** button next to the section heading.
3. The automated flow:
   - Navigates to each org's SSO confirmation page (`/orgs/{slug}/sso`)
   - Clicks the submit button to authorize
   - Returns to the settings page and moves to the next org
4. State is persisted in a cookie so the flow survives page navigations
5. Once all orgs are processed, it navigates back to the originating page (or `/settings/sso` as fallback) and logs a summary

Organizations where the submit button can't be found (e.g., requires additional 2FA) are skipped and reported at the end.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) for your browser
2. Click the link below to install the script directly:

   **[Install github-sso-auto-signin.user.js](https://raw.githubusercontent.com/lavoiesl/tampermonkey-github-sso/main/github-sso-auto-signin.user.js)**

3. Tampermonkey will open a tab showing the script — click **Install**
4. Navigate to any GitHub page — if an SSO banner is shown, you'll see the **Auto SSO** button. You can also go to https://github.com/settings/sso directly for the **SSO sign in all** button.

## Development

```bash
npm install
npm test          # run unit tests (vitest)
npm run build     # bundle src/ modules into github-sso-auto-signin.user.js
```

The source of truth lives in `src/` as ES modules. The build step uses esbuild to bundle everything into a single IIFE suitable for Tampermonkey.

### Project structure

```
src/
  state.js          # Cookie-based state persistence
  url-matching.js   # URL pattern detection
  retry.js          # Retry utility with configurable attempts
  dom.js            # DOM queries (org detection, button injection, submit click)
  flow.js           # State machine transitions (start, resume, confirm, finish)
  main.js           # Entry point — routes based on URL and state
scripts/
  build.js          # esbuild bundler config
github-sso-auto-signin.user.js  # Built output (install this in Tampermonkey)
```

## Configuration

The script uses these defaults (defined in `src/state.js` and `src/flow.js`):

| Constant             | Value          | Description                              |
| -------------------- | -------------- | ---------------------------------------- |
| `COOKIE_KEY`         | `gh-auto-sso`  | Cookie name for persisting state         |
| `COOKIE_DURATION_MS` | 180000 (3 min) | Cookie TTL — auto-expires if flow stalls |
| `RETRY_ATTEMPTS`     | 10             | Times to retry finding the submit button |
| `RETRY_INTERVAL_MS`  | 250            | Delay between retries                    |

## Credits

Based on the original idea by [@pozil](https://github.com/pozil): [gist](https://gist.github.com/pozil/252d4b04ec7308723a88ed4632b24c2c) (captured in [`reference.js`](reference.js)).

## License

MIT
