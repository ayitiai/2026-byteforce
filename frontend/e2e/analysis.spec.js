import { expect, test } from '@playwright/test'

test('submits a case from HomePage and displays the mock analysis', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Votre question juridique').fill('Une personne a pris un objet sans autorisation.')
  // Pause time so the 1.4 s demo promise cannot finish before the SPA route assertion.
  await page.clock.pauseAt(new Date())
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/resultat$/)
  await expect(page.getByRole('status')).toContainText('Analyse en cours')
  await page.clock.fastForward(1400)
  await expect(page.getByRole('heading', { name: 'Résultat de l’analyse' })).toBeVisible()
  await expect(page.getByText('Qualifications possibles')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Scénario A' })).toBeVisible()
})

test('reports insufficient case detail and handles direct result navigation', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Votre question juridique').fill('Cas bref')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/resultat$/)
  await expect(page.getByText('Précisions utiles')).toBeVisible()
  await expect(page.getByText('Pouvez-vous préciser les faits')).toBeVisible()

  await page.goto('/resultat')
  await expect(page.getByRole('heading', { name: 'Aucune analyse en cours' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Commencer une analyse' })).toHaveAttribute('href', '/assistant')
})

test('shows a mock network error and lets the user return and retry', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Votre question juridique').fill('Situation __MOCK_ANALYSIS_NETWORK_ERROR__')
  await page.clock.pauseAt(new Date())
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/resultat$/)
  await expect(page.getByRole('status')).toContainText('Analyse en cours')
  await page.clock.fastForward(1400)
  await expect(page.getByRole('alert')).toContainText('L’analyse n’a pas abouti')

  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page).toHaveURL('/')
  await page.getByLabel('Votre question juridique').fill('Une personne a pris un objet sans autorisation.')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Analyse en cours')
  await page.clock.fastForward(1400)
  await expect(page.getByRole('heading', { name: 'Résultat de l’analyse' })).toBeVisible()
})

test('keeps the home and sign-in screens usable without horizontal overflow', async ({ page, isMobile }) => {
  await page.goto('/')
  if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  await page.getByRole('link', { name: 'Commencer une analyse' }).first().click()
  await expect(page).toHaveURL(/\/assistant$/)
  await expect(page.getByLabel('Votre question juridique')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.goto('/connexion')
  await expect(page.getByRole('heading', { name: 'Connectez-vous' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
