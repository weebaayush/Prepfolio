# Prepfolio
Build a personal software career plan, track it on multiple devices and take it into Excel.

[Deploy to Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/weebaayush/Prepfolio)

## V4 · Start here

1. Choose **AI planner** and enter a goal. Review the five proposed milestones and add any combination to the roadmap. Added tasks also appear in the weekly plan and workbook. Built-in browser AI requires a compatible browser, language and device, and may need a large initial download. The offline fallback matches your goal to a study template. Neither option uses a paid API.
2. Choose **Activity** and enter a GitHub handle. The browser loads up to 100 recent public events directly from GitHub. The heatmap shows available push, PR, review and issue events. Missing history, private commits and older activity are not counted.
3. Optionally enter a public repository name under that handle where you store accepted LeetCode solutions. The app checks the default branch on connect, on reopening after an hour, or hourly while the tab is active. You can also refresh manually. A file like `0001-two-sum/solution.py` matches the question bank. Filenames are estimates. The app never reads a LeetCode session or checks acceptance status. Uncheck a false match to suppress reimport. Imported solves use the import date and do not inflate study streaks.
4. **Progress** and **Activity** show study streaks in local calendar days. A task completion, increased logged hours or a manual solve counts. Prior V3 solves have dates, but older task history cannot be reconstructed.
5. Use the moon or sun control for theme preference. The initial theme follows your device.
6. Sign in, select **Synced → Remember this device for 7 days** on your own device. The browser stores a non-exportable CryptoKey and bearer credential in IndexedDB for automatic login. Use **Forget this device** or **Sign out** to clear it. This is a local convenience period, not server-side credential revocation. Protect your browser profile.

[Enable Google and GitHub sign-in](OAUTH.md) for this Worker. Existing V3 sync keys keep working without changes. Each social provider opens its own plan. No new D1 tables or paid services are required.

## V3 · Accounts and progress

Select **Sign in → Create a synced account**, save the generated key in a password manager and confirm the upload. On another device open the same site, choose **Sign in**, and paste the key. No email service or social login is required. Anyone with the key controls the plan. There is no reset service.

- By default, sign-in lasts until sign-out or reload. Wait for **Synced** before leaving. Load the latest version before working on a second device. Writes use revision checks. If changes conflict, save a device copy before refreshing. There is no automatic merge.
- Guest data stays local. Creating a cloud plan copies it once. Signing out restores your guest plan. Only use **Save a copy on this device** on a trusted device because it replaces that guest plan. Signed-in questionnaire drafts are temporary. Completed answers sync.
- Progress shows hours remaining this week, today's focus, application follow-ups and your next task.
- Browser Web Crypto encrypts each snapshot with AES-GCM and a fresh random IV. The server receives ciphertext and a separate derived bearer token. D1 stores a hash of the token, a revision and the ciphertext. The app does not persist the original private key string. Protect devices and clipboard contents. This is a student project without a security audit. Keep sensitive records out.

## Run locally for free

With Node 24 installed, run `node local.mjs` in this folder and visit http://localhost:8080. No npm packages, payment details or external database are needed. This development server uses local.sqlite and should stay on localhost. Run `npm test` for the full test suite.

## Public hosting on Workers Free

Use the deployment link above with a free Cloudflare account. Select Workers Free, a free workers.dev address and a D1 binding named DB. For fresh provisioned databases, use `npm run deploy` so migrations run. Existing deployments with a manually initialized plans table can continue using `npx wrangler deploy` for V4. Leave paid upgrades off. Use a unique project and database name if prompted. A different hostname has separate browser storage. A new database has no access to old accounts.

For a manual setup, run `npm install`, `npx wrangler login`, then `npx wrangler d1 create prepfolio-plans`. Paste the returned database_id into the DB entry in wrangler.jsonc locally. Run `npm run deploy`. To simulate the Worker locally after installing Wrangler, use `npm run dev:worker`.

Free plans have usage limits. Sync can stop at quota. Keep Excel exports for reference. Public account creation is open and unaudited. Add abuse controls before a large rollout. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

## Static guest-only mode
From the extracted folder run `python -m http.server 8080 --directory dist` and open http://localhost:8080. Deploy the contents of dist to any static host. No build, account or API key is needed.

## Try it
Select Customize roadmap, choose a role and available time, then save. Complete a task, log study hours, track a project and an application, and check Progress. Export workbook creates an independent Excel snapshot. Changes in Excel cannot be imported. Only guest features work with static hosting. The browser stores one guest plan per origin and profile in localStorage. Clearing site data resets progress. Avoid shared browser profiles for private entries.

## Source
- dist/app.js handles role templates, scheduling, navigation and progress.
- dist/export.js builds seven worksheets with ExcelJS.
- dist/catalog.js contains study resources and problem metadata. Problems open on LeetCode. Some links may require an account or subscription. Reference indexes include https://github.com/kamyu104/LeetCode-Solutions and https://github.com/SeanPrashad/leetcode-patterns.
- dist/index.html, style.css and peak.svg define the interface.
- ExcelJS, Lucide and Manrope are bundled with license notices in dist.

## V2 · Guided planning

Choose **Personalize my plan** on the Roadmap page. Answer 19 questions one at a time, then check the summary and select **Build my roadmap**. Select any answer on the review screen to edit it directly. Close the questionnaire to resume later. Discarding a draft keeps the current plan.

- Your target role, experience, preferred language, skill ratings, project and job market shape the tasks.
- Your start date and deadline set 5–156 full weeks. Daily hours and rest days must add up to 1–80 hours a week.
- Check Weekly plan for your recurring routine. For example, five 2.5-hour weekdays plus two 4.5-hour weekend days give 21.5 hours. Keeping Monday free brings that to 19.
- The DSA goal is a planning estimate based on available hours, priority and confidence. Prior solves help select a starting topic. Check individual problems off yourself.
- Guided plans include Profile and Routine in addition to the original seven Excel sheets. Review personal details before sharing your workbook.

The questionnaire uses local rules. Guest answers stay local. Signed-in plans sync encrypted snapshots. Drafts use `prepfolio.interview.v2`. Confirmed plans use the existing `prepfolio1` key. Checkmarks are tied to tasks and logs to week start dates. Changing plan dates can hide logs from the current view.

## Tests

Run `npm test` with Node.js 24 for sync and planning tests. Tests cover seven roles, four priorities, short and long plans, existing progress, rest days, and reading back both Excel formats.
