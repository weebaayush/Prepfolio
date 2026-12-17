# Optional Google and GitHub setup

The production origin is https://prepfolio.weebaayush.workers.dev. Use the exact HTTPS address with no hash in either callback. Configure each provider independently. Private-key login is always available. Never put the values below in GitHub, frontend code, screenshots or chat.

## 1. Register the applications

| Provider | Setup | Authorized callback |
| --- | --- | --- |
| [GitHub](https://github.com/settings/applications/new) | Create an OAuth App named Prepfolio, with the production origin as homepage. Generate a client secret. | `https://prepfolio.weebaayush.workers.dev/auth/github/callback` |
| [Google](https://console.cloud.google.com/auth/clients) | Configure branding and audience, add your test account if in testing, then create a Web application OAuth client. Use the production origin for JavaScript origins if asked. | `https://prepfolio.weebaayush.workers.dev/auth/google/callback` |

## 2. Configure the Cloudflare Worker

In Workers & Pages → prepfolio → Settings → Variables and Secrets, add the following as runtime secrets. Use the same Worker and D1 binding already running V3. A billing upgrade is unnecessary.

| Name | Value |
| --- | --- |
| PLAN_SECRET | A new random 32-byte secret generated locally with `openssl rand -hex 32` or a password manager. Back it up securely. |
| GITHUB_CLIENT_ID | GitHub OAuth app client ID |
| GITHUB_CLIENT_SECRET | GitHub OAuth app client secret |
| GOOGLE_CLIENT_ID | Google web client ID |
| GOOGLE_CLIENT_SECRET | Google web client secret |

Save and deploy. If you only want one provider, set PLAN_SECRET and that provider's pair. Do not change PLAN_SECRET casually. A new value derives different keys, so existing social accounts will lose access to their old plans unless the original is restored.

## 3. Verify

Open [provider readiness](https://prepfolio.weebaayush.workers.dev/auth/providers). It returns enabled names only. An empty list means no complete configuration was detected. Select Sign in, authorize a provider, confirm the initial device copy, mark a test task, wait for Synced and sign back in with the same provider from a different profile. Test each provider separately. A failed callback leaves the local plan in place.

## Privacy and migration

The Worker uses OAuth authorization codes, PKCE, a state check and short-lived HttpOnly cookies. Provider access tokens are used to read the provider ID and discarded. The Worker derives the social account encryption key from its secret, provider and ID. This allows a server with the secret and ID to derive that key. Use the original sync-key method if you need client-only key generation.

To copy an existing key plan into a new provider plan, sign in with the V3 key, wait for Synced, then choose Save a copy on this device. This replaces your guest data and leaves an unencrypted local copy. Only do it on a trusted device. Sign out and use the provider for the first time to copy that guest plan. Existing provider plans take priority. Plans are separate thereafter.

## Cost and limits

No paid model, hosted auth subscription, new Worker or extra database is required. GitHub public API limits and Cloudflare Workers Free and D1 limits still apply. OAuth tests in `npm test` use simulated responses and no credentials.

[Google web flow](https://developers.google.com/identity/protocols/oauth2/web-server) · [GitHub OAuth](https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/authorizing-oauth-apps) · [Cloudflare secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
