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
