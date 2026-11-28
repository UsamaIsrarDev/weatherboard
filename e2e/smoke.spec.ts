import { expect, test } from '@playwright/test'
import { mockApis, searchAndSelect } from './mocks'

const FAV_KEY = 'weatherboard:favourites'

test.describe('search and weather', () => {
  test('search, pick a city, see current weather and exactly 5 forecast days', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')

    const box = page.getByRole('combobox', { name: 'City search' })
    await box.fill('k')
    await expect(page.getByRole('listbox')).toHaveCount(0) // minimum 2 characters

    await box.fill('kar')
    await expect(page.getByRole('option')).toHaveCount(2)
    await page.getByRole('option').first().click()

    await expect(page.getByRole('heading', { level: 2, name: /Karachi/ })).toBeVisible()
    await expect(page.locator('.wp-current__temp')).toContainText('24')
    await expect(page.getByText('61%')).toBeVisible()

    const cards = page.locator('.wp-day-card')
    await expect(cards).toHaveCount(5)
    await expect(cards.first().locator('.wp-day-card__label')).toHaveText('Today')
    await expect(page.locator('.wp-fallback-notice')).toHaveCount(0)
  })

  test('selecting a city does not trigger a phantom "No cities found"', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    await searchAndSelect(page)
    await expect(page.locator('.wp-current__temp')).toBeVisible()
    await page.waitForTimeout(500) // longer than the 200 ms debounce
    await expect(page.getByText(/No cities found/)).toHaveCount(0)
  })

  test('empty field shows a validation message on blur', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    const box = page.getByRole('combobox', { name: 'City search' })
    await box.focus()
    await box.blur()
    await expect(page.getByRole('alert')).toContainText('Enter a city name to search')
  })

  test('falls back to Open-Meteo when OpenWeatherMap is rate limited', async ({ page }) => {
    await mockApis(page, { owm: 429 })
    await page.goto('/')
    await searchAndSelect(page)
    await expect(page.locator('.wp-fallback-notice')).toContainText('Open-Meteo')
    await expect(page.locator('.wp-day-card')).toHaveCount(5)
  })

  test('shows a specific error with a hint when both weather sources fail', async ({ page }) => {
    await mockApis(page, { owm: 500, meteo: 500 })
    await page.goto('/')
    await searchAndSelect(page)
    await expect(page.getByText(/having problems right now/)).toBeVisible()
    await expect(page.getByRole('button', { name: /retry/i })).toBeVisible()
    await expect(page.getByText('Something went wrong')).toHaveCount(0)
  })

  test('shows a specific error for a rejected GeoDB key', async ({ page }) => {
    await mockApis(page, { geo: 403 })
    await page.goto('/')
    await page.getByRole('combobox', { name: 'City search' }).fill('kar')
    await expect(page.getByRole('alert')).toContainText('rejected the API key')
    await expect(page.getByRole('button', { name: /retry/i })).toBeVisible()
  })
})

test.describe('favourites', () => {
  test('save, survive a reload, then remove with confirmation', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    await expect(page.getByText(/No favourites yet/)).toBeVisible()

    await searchAndSelect(page)
    await page.getByRole('button', { name: 'Save Karachi to favourites' }).click()
    await expect(page.getByRole('button', { name: /Karachi is saved/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByLabel('1 of 5 saved cities')).toBeVisible()

    await page.reload()
    await expect(page.getByLabel('1 of 5 saved cities')).toBeVisible()

    // Cancel keeps it
    await page.getByRole('button', { name: 'Remove Karachi from favourites' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Remove Karachi from favourites?')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByLabel('1 of 5 saved cities')).toBeVisible()

    // Escape keeps it
    await page.getByRole('button', { name: 'Remove Karachi from favourites' }).click()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByLabel('1 of 5 saved cities')).toBeVisible()

    // Remove deletes it
    await page.getByRole('button', { name: 'Remove Karachi from favourites' }).click()
    await dialog.getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByText(/No favourites yet/)).toBeVisible()
  })

  test('refuses a 6th favourite with a clear message', async ({ page }) => {
    await mockApis(page)
    const five = Array.from({ length: 5 }, (_, i) => ({
      name: `City${i}`, country: 'X', countryCode: 'XX', lat: 10 + i, lon: 20 + i,
    }))
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [FAV_KEY, JSON.stringify(five)],
    )
    await page.goto('/')
    await expect(page.getByLabel('5 of 5 saved cities')).toBeVisible()

    await searchAndSelect(page)
    await page.getByRole('button', { name: 'Save Karachi to favourites' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'up to 5 cities' })).toBeVisible()
    await expect(page.getByLabel('5 of 5 saved cities')).toBeVisible()
  })

  test('corrupted stored favourites are ignored, the app still loads', async ({ page }) => {
    await mockApis(page)
    await page.addInitScript(() => localStorage.setItem('weatherboard:favourites', 'abc123'))
    await page.goto('/')
    await expect(page.getByText(/No favourites yet/)).toBeVisible()
  })
})

test.describe('last city and layout', () => {
  test('restores the last viewed city on launch', async ({ page }) => {
    await mockApis(page)
    await page.goto('/')
    await searchAndSelect(page)
    await expect(page.locator('.wp-current__temp')).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { level: 2, name: /Karachi/ })).toBeVisible()
    await expect(page.locator('.wp-current__temp')).toBeVisible()
  })

  for (const width of [375, 768, 1280]) {
    test(`no horizontal scroll at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await mockApis(page)
      await page.goto('/')
      await searchAndSelect(page)
      await expect(page.locator('.wp-day-card')).toHaveCount(5)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  test('offline banner appears when the browser goes offline', async ({ page, context }) => {
    await mockApis(page)
    await page.goto('/')
    await searchAndSelect(page)
    await expect(page.locator('.wp-current__temp')).toBeVisible()

    await context.setOffline(true)
    await expect(page.getByText(/You're offline/)).toBeVisible()
    await expect(page.getByText(/Showing the last saved weather for Karachi/)).toBeVisible()

    await context.setOffline(false)
    await expect(page.getByText(/You're offline/)).toBeHidden()
  })
})
