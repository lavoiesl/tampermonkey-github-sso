#!/usr/bin/env node

import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const ENTRY = resolve(ROOT, 'src/main.js');
const OUT = resolve(ROOT, 'github-sso-auto-signin.user.js');

const BANNER = `// ==UserScript==
// @name         GitHub SSO Auto Sign-In
// @namespace    https://github.com/lavoiesl/tampermonkey-github-sso
// @version      1.0
// @description  Automates SSO sign-in for all pending organizations from /settings/sso
// @author       lavoiesl
// @match        https://github.com/settings/sso
// @match        https://github.com/orgs/*/sso*
// @grant        none
// ==/UserScript==`;

buildSync({
  entryPoints: [ENTRY],
  bundle: true,
  format: 'iife',
  outfile: OUT,
  banner: { js: BANNER },
  charset: 'utf8',
  target: 'es2020',
  logLevel: 'info',
});
