import { USE_MOCKS } from './config.js'
import { apiRequest } from './http.js'
import { assertMocksAllowed, mockAnalysis, mockArticles, MOCK_ANALYSIS_NETWORK_ERROR } from './mocks.js'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Calls go through the shared client (services/http.js): auth header, timeout
// and French error messages.

export async function analyzeCase(facts) {
  if (USE_MOCKS) return analyzeCaseMock(facts)

  return apiRequest('/api/v1/analyze', {
    method: 'POST',
    body: { query: facts },
  })
}

export async function analyzeCaseMock(facts) {
    assertMocksAllowed()
    await wait(1400)
    if (facts.includes(MOCK_ANALYSIS_NETWORK_ERROR)) {
      throw new Error('Le service de démonstration est momentanément indisponible.')
    }
    if (facts.trim().length < 20) {
      return { ...mockAnalysis, status: 'insufficient_information', possible_qualifications: [], scenarios: [], clarification_questions: ['Pouvez-vous préciser les faits, les personnes concernées et le contexte ?'] }
    }
    const mentionsViolence = /violence|violent/i.test(facts)
    return {
      ...mockAnalysis,
      status: 'success',
      case_summary: mentionsViolence
        ? `${mockAnalysis.case_summary} Un usage de la violence est également mentionné.`
        : mockAnalysis.case_summary,
      scenarios: mockAnalysis.scenarios.map((scenario, index) =>
        mentionsViolence && index === 1
          ? {
              ...scenario,
              description:
                'La violence est mentionnée dans les faits ; une autre disposition pourrait devenir pertinente et doit être vérifiée dans les sources.',
            }
          : scenario,
      ),
    }
}

export async function searchArticles(query, { jurisdiction = 'HT', corpora } = {}) {
  if (USE_MOCKS) {
    assertMocksAllowed()
    await wait(400)
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return mockArticles

    return mockArticles.filter((article) =>
      `${article.title} ${article.content} ${article.document_title} ${article.article_number}`
        .toLocaleLowerCase()
        .includes(normalizedQuery),
    )
  }

  return apiRequest('/api/v1/search', {
    method: 'POST',
    body: { query, jurisdiction, ...(Array.isArray(corpora) ? { corpora } : {}) },
  })
}

export async function getArticle(id) {
  if (USE_MOCKS) {
    assertMocksAllowed()
    await wait(300)
    return mockArticles.find((article) => article.id === id) ?? null
  }

  return apiRequest(`/api/v1/articles/${encodeURIComponent(id)}`)
}

export async function explainText(text) {
  if (USE_MOCKS) {
    assertMocksAllowed()
    await wait(600)
    return {
      explanation:
        "Explication simplifiée générée par l'IA (exemple). Consultez toujours le texte officiel.",
    }
  }

  return apiRequest('/api/v1/explain', {
    method: 'POST',
    body: { text },
  })
}
