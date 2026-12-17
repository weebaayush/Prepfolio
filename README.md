# Prepfolio
Build a personal software career plan and take it into Excel.

## Run
From the extracted folder run `python -m http.server 8080 --directory dist` and open http://localhost:8080. Deploy the contents of dist to any static host. No build, account or API key is needed.

## Try it
Select Customize roadmap, choose a role and available time, then save. Complete a task, log study hours, track a project and an application, and check Progress. Export workbook creates an independent Excel snapshot. Changes in Excel cannot be imported. The browser stores one plan per origin and profile in localStorage. Clearing site data resets progress. Avoid shared browser profiles for private entries.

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

The questionnaire uses local rules. No external service receives your answers. Drafts use `prepfolio.interview.v2`. Confirmed plans use the existing `prepfolio1` key. Checkmarks are tied to tasks and logs to week start dates. Changing plan dates can hide logs from the current view.

## Tests

Run `node test.cjs` with Node.js 20 or newer. Tests cover seven roles, four priorities, short and long plans, existing progress, rest days, and reading back both Excel formats.
