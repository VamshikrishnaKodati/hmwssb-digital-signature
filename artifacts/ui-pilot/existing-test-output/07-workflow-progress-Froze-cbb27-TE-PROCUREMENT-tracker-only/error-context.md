# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 07-workflow-progress.spec.js >> Frozen WorkflowProgress — current-phase-only >> PROCUREMENT record (FCNGenerated): ESTIMATE COMPLETE + PROCUREMENT tracker only
- Location: tests\e2e\07-workflow-progress.spec.js:35:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('[data-testid="workflow-progress"]')
Expected: visible
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 20000ms
  - waiting for locator('[data-testid="workflow-progress"]')

```

```yaml
- link "Skip to content":
  - /url: "#app-main"
- banner:
  - button "Open navigation (Ctrl+B)"
  - link "HMWSSB Official Logo HMWSSB Works Management System":
    - /url: /dashboard
    - img "HMWSSB Official Logo"
    - paragraph: HMWSSB
    - paragraph: Works Management System
  - text: Clean Water Healthy Hyderabad Brighter Tomorrow
  - img: HMWSSB
  - button "Switch to dark mode"
  - link "Notifications (13 unread)":
    - /url: /notifications
    - text: "13"
  - button "D Dr. Priya Nair Director of Administration":
    - text: D
    - paragraph: Dr. Priya Nair
    - paragraph: Director of Administration
- navigation "Breadcrumb":
  - list:
    - listitem:
      - link "Dashboard":
        - /url: /dashboard
    - listitem:
      - link "Estimates":
        - /url: /estimates
    - listitem: Estimate Details
- main:
  - paragraph: Estimate EST-2430 was not found.
  - button "Retry"
```

# Test source

```ts
  1  | const { test, expect } = require('@playwright/test');
  2  | 
  3  | async function loginAs(page, username) {
  4  |   await page.goto('/login');
  5  |   await page.waitForSelector('input[name="username"]', { timeout: 15000 });
  6  |   await page.fill('input[name="username"]', username);
  7  |   await page.fill('input[name="password"]', 'password123');
  8  |   await page.click('button[type="submit"]');
  9  |   await page.waitForURL('**/dashboard', { timeout: 20000 });
  10 | }
  11 | 
  12 | test.describe('Frozen WorkflowProgress — current-phase-only', () => {
  13 |   test('ESTIMATE record (Draft): only ESTIMATE tracker, NO future phase rows', async ({ page }) => {
  14 |     await loginAs(page, 'manager');
  15 |     await page.goto('/estimates/2429'); // Draft
  16 |     const wf = page.locator('[data-testid="workflow-progress"]');
  17 |     await expect(wf).toBeVisible({ timeout: 20000 });
  18 | 
  19 |     // Only ESTIMATE renders as the active tracker
  20 |     await expect(page.locator('[data-testid="phase-active-0"]')).toBeVisible();
  21 |     await expect(page.locator('[data-testid="phase-active-0"]')).toContainText('ESTIMATE');
  22 |     await expect(page.locator('[data-testid="phase-active-1"]')).toHaveCount(0);
  23 |     await expect(page.locator('[data-testid="phase-active-2"]')).toHaveCount(0);
  24 |     await expect(page.locator('[data-testid="phase-active-3"]')).toHaveCount(0);
  25 |     await expect(page.locator('[data-testid="phase-active-4"]')).toHaveCount(0);
  26 |     await expect(page.locator('[data-testid="phase-active-5"]')).toHaveCount(0);
  27 | 
  28 |     // No completed summaries, no future rows — nothing below the active card
  29 |     await expect(page.locator('[data-testid^="phase-"]:not([data-testid^="phase-active-"])')).toHaveCount(0);
  30 |     // Current stage = Draft, owner shown
  31 |     await expect(wf.getByText('Draft').first()).toBeVisible();
  32 |     await expect(wf.getByText('Current Owner')).toBeVisible();
  33 |   });
  34 | 
  35 |   test('PROCUREMENT record (FCNGenerated): ESTIMATE COMPLETE + PROCUREMENT tracker only', async ({ page }) => {
  36 |     await loginAs(page, 'director_admin');
  37 |     await page.goto('/estimates/2430'); // FCNGenerated
  38 |     const wf = page.locator('[data-testid="workflow-progress"]');
> 39 |     await expect(wf).toBeVisible({ timeout: 20000 });
     |                      ^ Error: expect(locator).toBeVisible() failed
  40 | 
  41 |     // "ESTIMATE" is a compact complete summary (green)
  42 |     await expect(page.locator('[data-testid="phase-0"]')).toHaveCount(1);
  43 |     await expect(page.locator('[data-testid="phase-0"]')).toContainText('ESTIMATE');
  44 |     await expect(page.locator('[data-testid="phase-0"]')).toContainText('Complete');
  45 |     // "PROCUREMENT" is the active tracker
  46 |     await expect(page.locator('[data-testid="phase-active-1"]')).toBeVisible();
  47 |     await expect(page.locator('[data-testid="phase-active-1"]')).toContainText('PROCUREMENT');
  48 |     // Only procurement stages appear inside the active tracker
  49 |     const activeText = await page.locator('[data-testid="phase-active-1"]').textContent();
  50 |     expect(activeText).toContain('FCN Generation');
  51 |     expect(activeText).toContain('Administrative Sanction');
  52 |     expect(activeText).toContain('Technical Sanction');
  53 |     // No other trackers, no future rows
  54 |     await expect(page.locator('[data-testid^="phase-active-"]')).toHaveCount(1);
  55 |     await expect(page.locator('[data-testid^="phase-"]:not([data-testid^="phase-active-"])')).toHaveCount(1);
  56 |   });
  57 | 
  58 |   test('WORK EXECUTION record (WorkStarted): 4 completed summaries + WORK EXECUTION tracker only', async ({ page }) => {
  59 |     await loginAs(page, 'site_engineer');
  60 |     await page.goto('/estimates/2748'); // WorkStarted
  61 |     const wf = page.locator('[data-testid="workflow-progress"]');
  62 |     await expect(wf).toBeVisible({ timeout: 20000 });
  63 | 
  64 |     // Completed summaries for the 4 prior sections
  65 |     await expect(page.locator('[data-testid="phase-0"]')).toContainText('ESTIMATE');
  66 |     await expect(page.locator('[data-testid="phase-1"]')).toContainText('PROCUREMENT');
  67 |     await expect(page.locator('[data-testid="phase-2"]')).toContainText('TENDER');
  68 |     await expect(page.locator('[data-testid="phase-3"]')).toContainText('AGENCY SELECTION');
  69 |     // Active tracker is WORK EXECUTION only
  70 |     await expect(page.locator('[data-testid="phase-active-4"]')).toBeVisible();
  71 |     await expect(page.locator('[data-testid="phase-active-4"]')).toContainText('WORK EXECUTION');
  72 |     const activeText = await page.locator('[data-testid="phase-active-4"]').textContent();
  73 |     for (const s of ['Work Order', 'Agreement', 'Work Start', 'Work Progress', 'Measurement', 'Completion']) {
  74 |       expect(activeText).toContain(s);
  75 |     }
  76 |     // No future section rendered (BILLING & PAYMENT must NOT appear as a row or tracker)
  77 |     await expect(page.locator('[data-testid="phase-5"]')).toHaveCount(0);
  78 |     await expect(page.locator('[data-testid="phase-active-5"]')).toHaveCount(0);
  79 |     await expect(page.locator('[data-testid^="phase-active-"]')).toHaveCount(1);
  80 |     await expect(page.locator('[data-testid^="phase-"]:not([data-testid^="phase-active-"])')).toHaveCount(4);
  81 |   });
  82 | 
  83 |   test('Stage click opens workflow stage detail drawer with canonical label', async ({ page }) => {
  84 |     await loginAs(page, 'director_admin');
  85 |     await page.goto('/estimates/2430'); // FCNGenerated
  86 |     const wf = page.locator('[data-testid="workflow-progress"]');
  87 |     await expect(wf).toBeVisible({ timeout: 20000 });
  88 | 
  89 |     const stageBtn = wf.locator('button', { hasText: 'Administrative Sanction' }).first();
  90 |     await stageBtn.click();
  91 |     // Drawer opens (fixed backdrop + right panel), header eyebrow + canonical h3 title
  92 |     await expect(page.locator('div.fixed.inset-0.z-50')).toBeVisible({ timeout: 5000 });
  93 |     await expect(page.locator('div.fixed.inset-0.z-50').getByText('Workflow Stage')).toBeVisible();
  94 |     await expect(page.locator('div.fixed.inset-0.z-50 h3')).toHaveText('Administrative Sanction');
  95 |   });
  96 | });
```