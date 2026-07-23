// ==UserScript==
// @name         GitHub Auto SSO
// @namespace    http://pozil.github.io
// @version      1.0
// @description  Adds a button that lets you automatically signs-in to all orgs that requires SSO login (instead of clicking 3x per org)
// @author       pozil
// @match        https://github.com/*
// ==/UserScript==

(function() {
    'use strict';
    const GITHUB_HOME_URL = 'https://github.com/';
    const GITHUB_RUN_REGEX = /^https:\/\/github\.com(?:\/notifications)?\/?$/;
    const SSO_URL_REGEX = /https:\/\/github\.com\/orgs\/([a-z\-]+)\/sso/;
    const SAML_INITIATE_URL_REGEX = /https:\/\/github\.com\/orgs\/[a-z\-]+\/saml\/initiate/;

    const COOKIE_DURATION = 180000; // 3 minutes
    const COOKIE_KEY = 'gh-auto-sso';

    var context = loadRuntimeContext();

    const url = window.location.href;
    if (context.isRunning) { // SSO started
        if (GITHUB_RUN_REGEX.test(url)) { // Homepage
            continueSsoFromHome();
        } else if (SSO_URL_REGEX.test(url)) { // SSO start confirmation page
            retry(continueFromSsoPage, 10);
        } else if (SAML_INITIATE_URL_REGEX.test(url)) { // SSO end confirmation page
            retry(skipSsoOnSamlError, 10);
        }
    } else if (GITHUB_RUN_REGEX.test(url)) { // SSO hasn't started yet and we're on home page
        setTimeout(addGlobalSsoButton, 1000);
    }

    /**
    * Adds a button to start the multi org SSO script
    */
    function addGlobalSsoButton() {
        const banner = document.querySelector('[data-testid="global-sso-banner"]');
        const popUpButton = banner.querySelector('button[aria-haspopup="true"]');

        const button = document.createElement('button');
        button.type = 'button';
        button.className = popUpButton.className;
        button.onclick = startSsoFromHome;

        const srcButtonContent = popUpButton.querySelector('[data-component="buttonContent"]');
        const buttonContent = srcButtonContent.cloneNode(true);
        buttonContent.querySelector('[data-component="text"]').innerHTML = 'SSO all';
        button.appendChild(buttonContent);

        popUpButton.parentElement.appendChild(button);
        return true;
    }

    /**
    * Remove global SSO button and start multi org SSO process
    */
    function startSsoFromHome(event) {
        event.target.remove();
        context.isRunning = true;
        saveRuntimeContext(context);
        continueSsoFromHome();
    }

    /**
    * Resume/start SSO process from the GitHub home page
    */
    function continueSsoFromHome() {
        const banner = document.querySelector('[data-testid="global-sso-banner"]');

        if (context.isSigningIn) {
            // SSO just succeeded
            context.isSigningIn = false;
            saveRuntimeContext(context);
        }

        // Look at the next org
        if (banner) {
            // Sign in next org
            const popUpButton = banner.querySelector('button[aria-haspopup="true"]');
            popUpButton.click();

            retry(() => continueSsoFromPopUp(popUpButton.id));
        } else {
            // Done with all orgs
            context.isRunning = false;
            saveRuntimeContext(context);
        }
        return true;
    }

    function continueSsoFromPopUp(id) {
        try {
            const popUp = document.querySelector('#__primerPortalRoot__ [aria-labelledby="'+id+'"]')
            const link = popUp.querySelector('a[href^="/orgs/"][href*="/sso"]')
            window.location = link.href;
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
    * Automatically click on Continue button in SSO transition page
    */
    function continueFromSsoPage() {
        const continueButton = document.querySelector('button[type=submit]');
        if (continueButton) {
            context.isSigningIn = true;
            saveRuntimeContext(context);
            continueButton.click();
            return true;
        }
        return false;
    }

    /**
    * Skip org sign in if a warning is displayed (eg: unauthorized IP)
    */
    function skipSsoOnSamlError() {
        const warning = document.querySelector('#js-pjax-container svg.octicon-alert');
        if (warning) {
            // SSO failed
            const org = context.ssoOrgs.shift();
            context.ssoFailedOrgs.push(org);
            context.isSigningIn = false;
            saveRuntimeContext(context);
            window.location = GITHUB_HOME_URL;
            return true;
        }
        return false;
    }

    /**
    * Runs a function a number of times till it reports success.
    * Each attempt is separated by a small break.
    * @param callFunction {function} pointer to a function that will be retried. Function must return a boolean that indicates success.
    * @param retries {number} number of retries left till we abort
    */
    function retry(callFunction, retries) {
        const success = callFunction();
        if (!success) {
            const newRetries = retries -1;
            if (newRetries === 0) {
                resetContext();
                log('Giving up after several retries');
            } else {
                setTimeout(() => {
                    retry(callFunction, newRetries);
                }, 250);
            }
        }
    }

    /**
    * Parse the list of orgs that require SSO
    * @returns [string] list of org names that require SSO
    */
    function getSsoOrgs() {
        const ssoOrgs = [];
        const links = document.querySelectorAll('a[href^="/orgs/"][href*="/sso"]');
        links.forEach(link => {
            const matches = link.href.match(SSO_URL_REGEX);
            if (matches) {
                ssoOrgs.push(matches[1]);
            }
        });
        return ssoOrgs;
    }

    function resetContext() {
        saveRuntimeContext({});
    }

    /**
    * Save script runtime context to a cookie
    */
    function saveRuntimeContext(context) {
        const d = new Date();
        d.setTime(d.getTime() + COOKIE_DURATION);
        document.cookie = `${COOKIE_KEY}=${escape(
            JSON.stringify(context)
        )}; expires=${d.toUTCString()}; path=/`;
    };

    /**
    * Load script runtime context from cookie
    */
    function loadRuntimeContext() {
        const name = `${COOKIE_KEY}=`;
        const ca = document.cookie.split(';');
        for (let i = 0; i < ca.length; i++) {
            let c = ca[i];
            while (c.charAt(0) === ' ') {
                c = c.substring(1);
            }
            if (c.indexOf(name) === 0) {
                return JSON.parse(unescape(c.substring(name.length, c.length)));
            }
        }
        return {
            isRunning: false,
            isSigningIn: false
        };
    };

    /**
    * Logs a message to the console
    * @param message {String}
    */
    function log(message) {
        console.log(`GitHub auto SSO: ${message}`);
    }
})();