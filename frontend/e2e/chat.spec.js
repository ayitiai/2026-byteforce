import { expect, test } from '@playwright/test'

let pageErrors

test.beforeEach(async ({ page }) => {
  pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error))
})

test.afterEach(() => {
  expect(pageErrors).toEqual([])
})

test('sends a message and shows the service reply', async ({ page }) => {
  await page.route('**/api/v1/answers', async (route) => {
    const body = route.request().postDataJSON()
    expect(body).toMatchObject({ question: 'Qu’est-ce qu’un bail ?', jurisdictions: ['HT'], language: 'fr' })
    await route.fulfill({
      json: {
        status: 'success',
        answer: 'Réponse fournie par le service de test.',
        jurisdictions: ['HT'],
        citations: [{ document: 'Code civil haïtien', article: '1168', source_url: 'https://example.org/cc' }],
        limitations: [],
      },
    })
  })
  await page.goto('/assistant')
  await page.getByLabel('Votre question juridique').fill('Qu’est-ce qu’un bail ?')
  await page.getByRole('button', { name: 'Envoyer le message' }).click()

  await expect(page).toHaveURL(/\/assistant\/c\//)
  await expect(page.getByText('Réponse fournie par le service de test.')).toBeVisible()
  await expect(page.getByRole('link', { name: /Consulter la source/ })).toHaveAttribute('href', 'https://example.org/cc')
})

test('a question asked on the home page is sent once, without a second submit', async ({ page }) => {
  const questions = []
  await page.route('**/api/v1/answers', async (route) => {
    questions.push(route.request().postDataJSON().question)
    await route.fulfill({
      json: { status: 'success', answer: 'Réponse à la question de l’accueil.', jurisdictions: ['HT'], citations: [], limitations: [] },
    })
  })
  await page.goto('/')
  await page.getByLabel('Votre question juridique').fill('Quelle est la durée du mandat présidentiel ?')
  await page.getByRole('button', { name: 'Envoyer la question' }).click()

  await expect(page).toHaveURL(/\/assistant\/c\//)
  await expect(page.getByText('Réponse à la question de l’accueil.')).toBeVisible()
  // Back returns to the home page, not to /assistant (which would send it again).
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  expect(questions).toEqual(['Quelle est la durée du mandat présidentiel ?'])
})

test('shows an explicit error when the service is unreachable, then retries', async ({ page }) => {
  let calls = 0
  await page.route('**/api/v1/answers', (route) =>
    ++calls === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { status: 'success', answer: 'Deuxième essai réussi.', jurisdictions: ['HT'], citations: [], limitations: [] } }),
  )
  await page.goto('/assistant')
  await page.getByLabel('Votre question juridique').fill('Question')
  await page.getByRole('button', { name: 'Envoyer le message' }).click()
  await expect(page.getByRole('alert')).toContainText('503')
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByText('Deuxième essai réussi.')).toBeVisible()
})

test('navigates with the sidebar or mobile drawer', async ({ page, isMobile }) => {
  await page.goto('/assistant')
  if (isMobile) {
    await page.getByRole('button', { name: 'Ouvrir la navigation' }).click()
  }
  const sidebar = page.getByRole('complementary', { name: 'Navigation principale' })
  await sidebar.getByRole('link', { name: 'Recherche juridique' }).click()
  await expect(page).toHaveURL(/\/base-juridique$/)
  await expect(page.getByRole('heading', { name: 'Recherche juridique', level: 1 }).first()).toBeVisible()
  if (isMobile) await expect(sidebar).not.toBeInViewport()
})

test('collapses the desktop sidebar and keeps the choice after reload', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop only')
  await page.goto('/assistant')
  await page.getByRole('button', { name: 'Fermer la barre latérale' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Ouvrir la barre latérale' })).toBeVisible()
})

test('ephemeral conversation is not kept', async ({ page, isMobile }) => {
  await page.route('**/api/v1/answers', (route) =>
    route.fulfill({ json: { status: 'success', answer: 'Réponse éphémère.', jurisdictions: ['HT'], citations: [], limitations: [] } }),
  )
  await page.goto('/assistant?ephemere=1')
  await page.getByLabel('Votre question juridique').fill('Question confidentielle')
  await page.getByRole('button', { name: 'Envoyer le message' }).click()
  await expect(page.getByText('Réponse éphémère.')).toBeVisible()

  const stored = await page.evaluate(() => localStorage.getItem('juripredict.conversations.v1') ?? '')
  expect(stored).not.toContain('Question confidentielle')
  if (!isMobile) {
    await expect(page.getByRole('complementary', { name: 'Navigation principale' })).not.toContainText('Question confidentielle')
  }
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Conversation introuvable' }).first()).toBeVisible()
})

test('targets corpora announced by the server and shows multi-corpus sources', async ({ page }) => {
  await page.route('**/api/v1/corpora', (route) =>
    route.fulfill({
      json: {
        corpora: [
          { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'available' },
          { id: 'PENAL_RAG', status: 'available' },
          { id: 'CONSTITUTIONAL_RAG', status: 'maintenance' },
        ],
      },
    }),
  )
  let body
  await page.route('**/api/v1/answers', async (route) => {
    body = route.request().postDataJSON()
    await route.fulfill({
      json: {
        status: 'success',
        answer: 'Réponse ciblée sur le Code pénal.',
        jurisdictions: ['HT'],
        corpora_used: ['PENAL_RAG'],
        sources: [
          {
            source_id: 's1',
            corpus_id: 'PENAL_RAG',
            document_title: 'Code pénal haïtien',
            article_number: '1',
            page: 3,
            document_version: 'Édition de test',
            legal_status: 'to_be_verified',
            content_excerpt: 'Passage de test.',
            quote_type: 'direct',
            source_url: 'https://example.org/cp.pdf',
          },
        ],
        limitations: [],
      },
    })
  })

  await page.goto('/assistant')
  await page.getByRole('button', { name: /Textes à consulter/ }).click()
  await expect(page.getByRole('menuitemcheckbox', { name: /Constitution/ })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('menuitemcheckbox', { name: 'Code pénal' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Textes à consulter : Code pénal' })).toBeVisible()

  await page.getByLabel('Votre question juridique').fill('Qu’est-ce qu’une infraction ?')
  await page.getByRole('button', { name: 'Envoyer le message' }).click()
  await expect(page.getByText('Réponse ciblée sur le Code pénal.')).toBeVisible()
  expect(body).toMatchObject({ search_mode: 'targeted', corpora: ['PENAL_RAG'], engine: 'rag' })

  const sources = page.getByRole('region', { name: 'Sources juridiques' })
  await expect(sources).toContainText('Version : Édition de test')
  await expect(sources).toContainText('Statut à vérifier')
  await expect(sources.getByRole('link', { name: /Consulter la source/ })).toHaveAttribute('href', 'https://example.org/cp.pdf#page=3')
  await sources.getByRole('button', { name: 'Détails de la source' }).click()
  await expect(page.getByRole('dialog')).toContainText('« Passage de test. »')
  await expect(page.locator('body')).not.toContainText('PENAL_RAG')
})

test('offers to reconnect when the session has expired', async ({ page }) => {
  await page.route('**/api/v1/answers', (route) => route.fulfill({ status: 401, json: { detail: 'jwt expired' } }))
  await page.goto('/assistant')
  await page.getByLabel('Votre question juridique').fill('Question')
  await page.getByRole('button', { name: 'Envoyer le message' }).click()
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Reconnectez-vous')
  await expect(alert).not.toContainText('jwt expired')
  await expect(alert.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion')
  await expect(alert.getByRole('button', { name: 'Réessayer' })).toHaveCount(0)
})

test('Enter sends on desktop and adds a new line on touch keyboards', async ({ page, isMobile }) => {
  await page.route('**/api/v1/answers', (route) =>
    route.fulfill({ json: { status: 'success', answer: 'Réponse.', jurisdictions: ['HT'], citations: [], limitations: [] } }),
  )
  await page.goto('/assistant')
  const prompt = page.getByLabel('Votre question juridique')
  await prompt.fill('Première ligne')
  await prompt.press('Enter')
  if (isMobile) {
    // No Shift key on a touch keyboard: Enter must not send a half-written question.
    await expect(prompt).toHaveValue(/^Première ligne\n$/)
    await expect(page).toHaveURL(/\/assistant$/)
  } else {
    await expect(page).toHaveURL(/\/assistant\/c\//)
  }
})

// Runs with the default configuration: the notices must not depend on an environment variable.
test('a long answer opens on its question, with its reliability notices in view', async ({ page }) => {
  const paragraphs = Array.from({ length: 12 }, (_, index) => `Paragraphe ${index + 1}. ${'Texte de test. '.repeat(25)}`)
  await page.route('**/api/v1/answers', (route) =>
    route.fulfill({
      json: {
        status: 'partial',
        answer: paragraphs.join('\n\n'),
        jurisdictions: ['HT'],
        citations: [{ document: 'Texte de test', article: '1', verified: false }],
        warnings: [{ type: 'outdated', message: 'Alerte de test.' }],
        limitations: ['Limite de test.'],
      },
    }),
  )
  await page.goto('/assistant')
  // Two rounds: a first answer, then a follow-up below a long conversation.
  for (const question of ['Première question ?', 'Deuxième question ?']) {
    await page.getByLabel('Votre question juridique').fill(question)
    await page.getByRole('button', { name: 'Envoyer le message' }).click()
    const answer = page.getByRole('article', { name: 'Réponse de JuriPredict' }).last()
    await expect(page.getByRole('article', { name: 'Votre message' }).last()).toContainText(question)
    await expect(answer.getByText(/Paragraphe 1\./)).toBeAttached()
    for (const text of [/Réponse partielle/, 'Alerte de test.']) await expect(answer.getByText(text)).toBeInViewport()
    await expect(page.getByRole('article', { name: 'Votre message' }).last()).toBeInViewport()
    await expect(answer.getByText(/Paragraphe 1\./)).toBeInViewport()
    await expect(answer.getByText('Non vérifiée')).toBeAttached()
    await expect(answer.getByText('Limite de test.')).toBeAttached()
  }
})
