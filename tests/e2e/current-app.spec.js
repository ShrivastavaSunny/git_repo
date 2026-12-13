import { test, expect } from 'playwright/test'

test('home-care plan only shows needs selected by the user and does not invent timing', async ({ page }) => {
  await page.goto('/#/plan')
  await page.getByRole('button', { name: /AC service/ }).click()
  await expect(page.getByRole('heading', { name: 'Only the items you selected' })).toBeVisible()
  await expect(page.getByText('No date selected by you')).toBeVisible()
  await expect(page.getByText(/Suggested window:/)).toHaveCount(0)
})

test('AI organizer requires customer confirmation before adding a need', async ({ page }) => {
  await page.route('**/api/organize-need', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      decision: 'plan_existing_need',
      category: 'plumbing',
      clarification: 'none',
    }),
  }))
  await page.goto('/#/plan')
  await page.getByLabel('Your note').fill('The kitchen tap is leaking.')
  await page.getByRole('button', { name: 'Ask AI to organize' }).click()
  await expect(page.getByText(/This looks like a need you already mentioned/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Needs you chose to keep' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Add my note to the plan' }).click()
  await expect(page.getByRole('heading', { name: 'Needs you chose to keep' })).toBeVisible()
  await expect(page.getByText('The kitchen tap is leaking.')).toBeVisible()
})

test('AI organizer takes no action when user states no current need', async ({ page }) => {
  await page.route('**/api/organize-need', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      decision: 'no_action',
      category: 'unknown',
      clarification: 'none',
    }),
  }))
  await page.goto('/#/plan')
  await page.getByLabel('Your note').fill('Everything is fine and I do not need a service.')
  await page.getByRole('button', { name: 'Ask AI to organize' }).click()
  await expect(page.getByText(/No specific need was added/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Needs you chose to keep' })).toHaveCount(0)
})

test('AI organizer shows a fixed safety notice and does not add a hazardous task', async ({ page }) => {
  await page.route('**/api/organize-need', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      decision: 'safety_notice',
      category: 'appliance',
      clarification: 'none',
    }),
  }))
  await page.goto('/#/plan')
  await page.getByLabel('Your note').fill('The water heater room smells smoky.')
  await page.getByRole('button', { name: 'Ask AI to organize' }).click()
  await expect(page.getByRole('alert')).toContainText('This planner cannot assess immediate hazards')
  await expect(page.getByRole('heading', { name: 'Needs you chose to keep' })).toHaveCount(0)
})

test('discovery filters return a deep-linkable view', async ({ page }) => {
  await page.goto('/#/discovery')
  await page.getByLabel('Customer statements').fill('The plumber arrived late')
  await page.getByRole('button', { name: 'Analyze text' }).click()
  await expect(page.locator('.evidence-table article').getByText('The plumber arrived late')).toBeVisible()
  await page.getByLabel('Rating band').selectOption('1-2')
  await expect(page.getByText(/evidence items/)).toBeVisible()
})

test('discovery reports theme prevalence per review without invalid intervals', async ({ page }) => {
  await page.route('**/data/ingested.json', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 'one', source: 'apple', rating: 5, title: 'AC service', text: 'I need AC service.' },
      { id: 'two', source: 'play', rating: 5, title: 'Nice', text: 'Nice experience.' },
    ]),
  }))
  await page.goto('/#/discovery')
  await page.getByRole('button', { name: 'Load public app reviews' }).click()
  await expect(page.getByText(/Need clarity: 1\/2 reviews \(50%\); Wilson 95% interval \d+–\d+%/)).toBeVisible()
  await expect(page.getByText(/NaN/)).toHaveCount(0)
})

test('missing deduplicated evidence JSON renders an error instead of crashing', async ({ page }) => {
  await page.route('**/data/ingested.json', (route) =>
    route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  await page.goto('/#/discovery')
  await page.getByRole('button', { name: 'Load public app reviews' }).click()
  await expect(page.getByRole('alert')).toContainText('deduplicated public evidence file could not be loaded')
})

test('plan mark-handled interaction works', async ({ page }) => {
  await page.goto('/#/plan')
  await page.getByRole('button', { name: /Pest control/ }).click()
  await page.getByRole('button', { name: 'Mark handled' }).click()
  await expect(page.getByRole('button', { name: 'Added to my list ✓' })).toBeVisible()
})
