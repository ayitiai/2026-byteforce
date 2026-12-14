import { expect, test } from '@playwright/test'

test('a question typed on the home page opens the real assistant, never a simulated analysis', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Votre question juridique').fill('Une personne a pris un objet sans autorisation.')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/assistant$/)
  await expect(page.getByLabel('Votre question juridique')).toHaveValue('Une personne a pris un objet sans autorisation.')
  await expect(page.getByText('Qualifications possibles')).toHaveCount(0)
})

test('the former result page leads to the assistant', async ({ page }) => {
  await page.goto('/resultat')
  await expect(page).toHaveURL(/\/assistant$/)
})

test('keeps the home and sign-in screens usable without horizontal overflow', async ({ page, isMobile }) => {
  await page.goto('/')
  if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  await page.getByRole('link', { name: 'Accéder à JuriPredict AI' }).filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/assistant$/)
  await expect(page.getByLabel('Votre question juridique')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.goto('/connexion')
  await expect(page.getByRole('heading', { name: 'Connectez-vous' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
