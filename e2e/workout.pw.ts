import { expect, test } from '@playwright/test'
import { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library'
import type { Page } from '@playwright/test'

// Route mocking and service-worker-controlled pages interact differently by
// browser engine. Exercise the production worker separately below.
test.use({ serviceWorkers: 'block' })

async function encryptedDraft(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('workout-private', 1)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const request = db.transaction('drafts', 'readonly').objectStore('drafts').get('current')
          request.onsuccess = () => {
            db.close()
            resolve(request.result as string)
          }
          request.onerror = () => {
            db.close()
            reject(request.error)
          }
        }
      }),
  )
}

test('creates and saves a habit, then reopens the encrypted draft offline', async ({ page }) => {
  let snapshot: { sha: string; content: string } | null = null
  await page.route('https://api.github.com/repos/alice/fitness**', async (route) => {
    const url = route.request().url()
    if (!url.includes('/contents/')) return route.fulfill({ json: { private: true } })
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as { content: string; sha?: string }
      if (snapshot && body.sha !== snapshot.sha) return route.fulfill({ status: 409 })
      snapshot = { sha: 'revision-1', content: body.content }
      return route.fulfill({ json: { content: { sha: snapshot.sha } } })
    }
    if (!snapshot) return route.fulfill({ status: 404 })
    return route.fulfill({ json: snapshot })
  })

  await page.goto('/')
  await page.getByLabel('GitHub owner').fill('alice')
  await page.getByLabel('Repository name').fill('fitness')
  await page.getByLabel('GitHub access token').fill('test-secret-token')
  await page.getByLabel('Passphrase').fill('a long test passphrase')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('button', { name: 'Pair a device' })).toBeDisabled()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Habits' })
    .click()
  await page.getByLabel('New counter').fill('Private habit')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('Private habit')).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved to your repository.')).toBeVisible()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Pair a device' }).click()
  const pixels = await page
    .locator('section[aria-label="Pair another device"] svg')
    .evaluate(async (svg) => {
      const markup = new XMLSerializer().serializeToString(svg)
      const image = new Image()
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 320
      const context = canvas.getContext('2d')!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, 320, 320)
      context.drawImage(image, 32, 32, 256, 256)
      const rgba = context.getImageData(0, 0, 320, 320).data
      return Array.from({ length: 320 * 320 }, (_, index) => rgba[index * 4])
    })
  const source = new RGBLuminanceSource(new Uint8ClampedArray(pixels), 320, 320)
  const decoded = new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(source))).getText()
  expect(JSON.parse(decoded)).toMatchObject({
    kind: 'workout-pairing',
    passphrase: 'a long test passphrase',
    access: { owner: 'alice', repository: 'fitness', token: 'test-secret-token' },
  })
  await page.getByRole('button', { name: 'Hide code' }).click()
  const raw = await encryptedDraft(page)
  expect(raw).toBeTruthy()
  expect(raw).not.toContain('Private habit')
  expect(raw).not.toContain('test-secret-token')
  expect(snapshot).not.toBeNull()
  await page.unrouteAll({ behavior: 'wait' })
  await page.route('https://api.github.com/**', (route) => route.abort())
  await page.reload()
  await page.getByLabel('Passphrase').fill('a long test passphrase')
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(page.getByText('Offline: showing the local draft.')).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Habits' })
    .click()
  await expect(page.getByText('Private habit')).toBeVisible()
})

test('the built app shell opens offline after service worker installation', async ({ browser }) => {
  test.skip(!process.env.PW_PREVIEW, 'Requires the production build and service worker.')
  const context = await browser.newContext({ serviceWorkers: 'allow' })
  const page = await context.newPage()
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // The newly installed worker takes control on the next navigation.
  await page.reload()
  await expect(
    page.getByText('Connect your private GitHub repository to get started.'),
  ).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(
    page.getByText('Connect your private GitHub repository to get started.'),
  ).toBeVisible()
  await context.close()
})

test('logs and edits a strength set, then records a skipped rest', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.install({ time: new Date('2026-12-25T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-12-25T12:00:01Z'))
  await page.route('https://api.github.com/repos/alice/fitness**', (route) => {
    const url = route.request().url()
    return route.fulfill(url.includes('/contents/') ? { status: 404 } : { json: { private: true } })
  })
  await page.goto('/')
  await page.getByLabel('GitHub owner').fill('alice')
  await page.getByLabel('Repository name').fill('fitness')
  await page.getByLabel('GitHub access token').fill('token')
  await page.getByLabel('Passphrase').fill('test passphrase')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Strength' })
    .click()
  await page.getByRole('button', { name: /^Push/ }).click()
  const exercise = page
    .locator('article')
    .filter({ has: page.getByText('Bench press', { exact: true }) })
  await exercise.getByLabel('kg', { exact: true }).fill('30')
  await exercise.getByLabel('Reps').fill('8')
  await exercise.getByLabel('RiR').fill('2')
  await exercise.getByRole('button', { name: 'Add set' }).click()
  await expect(exercise.getByText(/30 kg × 8/)).toBeVisible()
  await exercise.getByRole('button', { name: 'Rest', exact: true }).click()
  await page.getByRole('button', { name: 'End rest' }).click()
  await expect(exercise.getByText(/0s rest/)).toBeVisible()
  await exercise.getByRole('button', { name: 'Edit', exact: true }).click()
  await exercise.getByLabel('Reps').first().fill('9')
  await exercise.getByRole('button', { name: 'Update set' }).click()
  await expect(exercise.getByText(/30 kg × 9/)).toBeVisible()
  await exercise.getByRole('button', { name: 'Rest', exact: true }).click()
  await page.clock.fastForward('00:15')
  await expect(page.getByRole('timer')).toContainText('15 / 120')
  await page.clock.fastForward('01:45')
  await expect(exercise.getByText(/120s rest/)).toBeVisible()
})

test('a second device can restore a saved snapshot with the recovery code', async ({ browser }) => {
  let snapshot: { sha: string; content: string } | null = null
  const first = await browser.newContext()
  const second = await browser.newContext()
  for (const context of [first, second]) {
    await context.route('https://api.github.com/repos/alice/fitness**', async (route) => {
      if (!route.request().url().includes('/contents/'))
        return route.fulfill({ json: { private: true } })
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON() as { content: string }
        snapshot = { sha: 'revision', content: body.content }
        return route.fulfill({ json: { content: { sha: 'revision' } } })
      }
      return snapshot ? route.fulfill({ json: snapshot }) : route.fulfill({ status: 404 })
    })
  }
  const setup = async (page: import('@playwright/test').Page, secret: string) => {
    await page.goto('/')
    await page.getByLabel('GitHub owner').fill('alice')
    await page.getByLabel('Repository name').fill('fitness')
    await page.getByLabel('GitHub access token').fill('token')
    await page.getByLabel('Passphrase').fill(secret)
    await page.getByRole('button', { name: 'Connect', exact: true }).click()
  }
  const firstPage = await first.newPage()
  await setup(firstPage, 'a memorable passphrase')
  await firstPage
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Habits' })
    .click()
  await firstPage.getByLabel('New counter').fill('Recovered habit')
  await firstPage.getByRole('button', { name: 'Add', exact: true }).click()
  await firstPage.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(firstPage.getByText('Saved to your repository.')).toBeVisible()
  await firstPage.getByRole('button', { name: 'Settings' }).click()
  await firstPage.getByRole('button', { name: 'Show recovery code' }).click()
  const recovery = await firstPage.locator('code').innerText()
  const secondPage = await second.newPage()
  await setup(secondPage, recovery)
  await secondPage
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Habits' })
    .click()
  await expect(secondPage.getByText('Recovered habit')).toBeVisible()
  await first.close()
  await second.close()
})

test('copies and imports pairing JSON on another device', async ({ browser }) => {
  let snapshot: { sha: string; content: string } | null = null
  const first = await browser.newContext()
  const second = await browser.newContext()
  for (const context of [first, second]) {
    await context.route('https://api.github.com/repos/alice/fitness**', async (route) => {
      if (!route.request().url().includes('/contents/'))
        return route.fulfill({ json: { private: true } })
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON() as { content: string }
        snapshot = { sha: 'revision', content: body.content }
        return route.fulfill({ json: { content: { sha: 'revision' } } })
      }
      return snapshot ? route.fulfill({ json: snapshot }) : route.fulfill({ status: 404 })
    })
  }
  const source = await first.newPage()
  await source.goto('/')
  await source.getByLabel('GitHub owner').fill('alice')
  await source.getByLabel('Repository name').fill('fitness')
  await source.getByLabel('GitHub access token').fill('token')
  await source.getByLabel('Passphrase').fill('a test passphrase')
  await source.getByRole('button', { name: 'Connect', exact: true }).click()
  await source.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(source.getByText('Saved to your repository.')).toBeVisible()
  await source.getByRole('button', { name: 'Settings' }).click()
  await source.getByRole('button', { name: 'Pair a device' }).click()
  await source.getByText('Copy setup JSON').click()
  const code = await source.getByLabel('Setup JSON').inputValue()
  await source.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (value: string) => Promise.resolve(sessionStorage.setItem('copied', value)),
      },
    })
  })
  await source.getByRole('button', { name: 'Copy JSON' }).click()
  await expect(source.getByRole('status')).toHaveText('Setup JSON copied.')
  expect(await source.evaluate(() => sessionStorage.getItem('copied'))).toBe(code)
  await source.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('Clipboard unavailable')) },
    })
  })
  await source.getByRole('button', { name: 'Copy JSON' }).click()
  await expect(source.getByRole('status')).toContainText('Select and copy the JSON below')

  const destination = await second.newPage()
  await destination.goto('/')
  await destination.getByRole('button', { name: 'Paste setup JSON' }).click()
  await destination.getByRole('textbox', { name: /Setup JSON/ }).fill('{broken')
  await destination.getByRole('button', { name: 'Use setup JSON' }).click()
  await expect(destination.getByRole('alert')).toHaveText('This is not valid Workout setup JSON.')
  await destination.getByRole('textbox', { name: /Setup JSON/ }).fill('{"kind":"wrong"}')
  await destination.getByRole('button', { name: 'Use setup JSON' }).click()
  await expect(destination.getByRole('alert')).toHaveText('This is not valid Workout setup JSON.')
  await destination.getByRole('textbox', { name: /Setup JSON/ }).fill(code)
  await destination.getByRole('button', { name: 'Use setup JSON' }).click()
  await expect(destination.getByLabel('GitHub owner')).toHaveValue('alice')
  await expect(destination.getByLabel('GitHub access token')).toHaveValue('token')
  await destination.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(destination.getByText('Data unlocked.')).toBeVisible()
  await first.close()
  await second.close()
})

test('keeps an unfinished cardio session and its details in the encrypted draft', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/alice/fitness**', (route) =>
    route.fulfill(
      route.request().url().includes('/contents/') ? { status: 404 } : { json: { private: true } },
    ),
  )
  await page.goto('/')
  await page.getByLabel('GitHub owner').fill('alice')
  await page.getByLabel('Repository name').fill('fitness')
  await page.getByLabel('GitHub access token').fill('token')
  await page.getByLabel('Passphrase').fill('a test passphrase')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Cardio' })
    .click()
  await page.getByRole('button', { name: 'Start session' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  const navigation = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(navigation.getByRole('button', { name: 'Cardio' })).toHaveAccessibleDescription(
    'Session in progress',
  )
  await navigation.getByRole('button', { name: 'Habits' }).click()
  await navigation.getByRole('button', { name: 'Cardio' }).click()
  await expect(page.getByText('Walking · Paused')).toBeVisible()
  await page.getByText('Session details', { exact: false }).click()
  await page.getByLabel('Distance (km), optional').fill('3.5')
  await page.getByLabel('Notes').fill('Treadmill walk')
  await expect(page.getByText('Unsaved changes · saved on this device')).toBeVisible()
  const raw = await encryptedDraft(page)
  expect(raw).toBeTruthy()
  expect(raw).not.toContain('Treadmill walk')
  await page.reload()
  await page.getByLabel('Passphrase').fill('a test passphrase')
  await page.getByRole('button', { name: 'Unlock' }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Cardio' })
    .click()
  await expect(page.getByLabel('Distance (km), optional')).toHaveValue('3.5')
  await expect(page.getByLabel('Notes')).toHaveValue('Treadmill walk')
  await page.getByRole('button', { name: 'Finish session' }).click()
  await expect(page.getByText(/3.5 km/)).toBeVisible()
})

test('records measurements and an outdoor route', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -23.55, longitude: -46.63, accuracy: 5 })
  await page.route('https://api.github.com/repos/alice/fitness**', (route) =>
    route.fulfill(
      route.request().url().includes('/contents/') ? { status: 404 } : { json: { private: true } },
    ),
  )
  await page.goto('/')
  await page.getByLabel('GitHub owner').fill('alice')
  await page.getByLabel('Repository name').fill('fitness')
  await page.getByLabel('GitHub access token').fill('token')
  await page.getByLabel('Passphrase').fill('a test passphrase')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Activity' })
    .click()
  await page.getByRole('button', { name: 'Log measurement' }).click()
  await page.getByLabel('Weight (kg)').fill('80')
  await page.getByLabel('Waist (cm)').fill('90')
  await page.getByRole('button', { name: 'Add measurements' }).click()
  await expect(page.getByText(/weight: 80 kg/)).toBeVisible()
  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  await expect(page.getByText('80–80 kg · 1 entries')).toBeVisible()
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await page.getByRole('button', { name: 'Measurements', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Strength' })).toBeHidden()
  const measurement = page.locator('article').filter({ hasText: 'weight: 80 kg' })
  await measurement.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Weight (kg)').fill('81')
  await page.getByRole('button', { name: 'Update measurements' }).click()
  await expect(page.getByText(/weight: 81 kg/)).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Cardio' })
    .click()
  await page.getByRole('button', { name: 'Start session' }).click()
  await page.getByRole('button', { name: 'Track outdoor route' }).click()
  await expect(page.getByText(/1 location points/)).toBeVisible()
  await context.setGeolocation({ latitude: -23.549, longitude: -46.63, accuracy: 5 })
  await expect(page.getByText(/2 location points/)).toBeVisible()
  await page.getByRole('button', { name: 'Finish session' }).click()
  await page.getByText('Session details', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Show route map' })).toBeVisible()
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2s0AAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  )
  await page.getByRole('button', { name: 'Show route map' }).click()
  await expect(page.getByRole('img', { name: 'Map of the recorded route' })).toBeVisible()
  await expect(page.locator('.leaflet-overlay-pane svg path')).toHaveCount(1)
})

test('follows the device light and dark appearance', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Workout' })).toBeVisible()
  const light = await page
    .locator('body')
    .evaluate((body) => getComputedStyle(body).backgroundColor)
  await page.emulateMedia({ colorScheme: 'dark' })
  const dark = await page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor)
  expect(dark).not.toBe(light)
})
