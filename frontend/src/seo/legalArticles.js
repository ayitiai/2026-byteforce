/**
 * Article pages of the official legal texts, published only after a human review.
 *
 * Review files live in content/legal-articles/*.json (format and procedure:
 * docs/audits/seo/03-phase2-implementation.md). At build time the
 * `virtual:reviewed-articles` module (vite.config.js) reads them through
 * `publishedArticles` below: only the articles a reviewer has compared with a
 * verified official edition reach the bundle, the pages and the sitemap.
 * Drafts, rejected articles and texts compared with an unverified copy are never
 * bundled. A file that breaks a rule stops the build instead of being skipped.
 *
 * Plain data only: no React, no browser API (vite.config.js imports it).
 */

export const REVIEW_STATUSES = ['to_review', 'reviewed', 'rejected']

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// "1", "8-1", "295", "17-bis": numbers as they are written in Haitian texts, URL-safe.
const ARTICLE_NUMBER = /^[0-9]+(?:-[0-9]+)*(?:-(?:bis|ter|quater))?$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const isText = (value) => typeof value === 'string' && value.trim().length > 0

export const articlePath = (textSlug, number) => `/ressources/textes/${textSlug}/articles/${number}`

/**
 * Checks one review file and returns its errors (empty when valid).
 * `documents` is the catalog of src/data/legalDocuments.js; `today` is YYYY-MM-DD.
 */
export function validateArticleFile(file, { documents, today, name = 'file' }) {
  const errors = []
  const fail = (message) => errors.push(`${name}: ${message}`)
  const text = file?.text
  if (!text || typeof text !== 'object') return [`${name}: "text" is missing.`]
  if (!SLUG.test(text.slug ?? '')) fail('text.slug must be lowercase words joined by hyphens.')
  if (!isText(text.title)) fail('text.title is required.')
  if (!isText(text.shortTitle)) fail('text.shortTitle is required.')
  if (!Array.isArray(file.articles)) return [...errors, `${name}: "articles" must be a list.`]

  const numbers = new Set()
  file.articles.forEach((article, index) => {
    const where = `article ${article?.number ?? `#${index + 1}`}`
    if (!ARTICLE_NUMBER.test(article?.number ?? '')) fail(`${where}: number must look like "12", "8-1" or "17-bis".`)
    if (numbers.has(article?.number)) fail(`${where}: listed twice.`)
    numbers.add(article?.number)
    if (!isText(article?.text)) fail(`${where}: text is empty.`)
    const review = article?.review
    if (!REVIEW_STATUSES.includes(review?.status)) {
      fail(`${where}: review.status must be one of ${REVIEW_STATUSES.join(', ')}.`)
      return
    }
    if (review.status !== 'reviewed') return

    // A published article must say who compared it, when, and with which official edition.
    if (!isText(review.reviewer)) fail(`${where}: review.reviewer is required to publish.`)
    if (!ISO_DATE.test(review.reviewedAt ?? '') || Number.isNaN(Date.parse(review.reviewedAt))) {
      fail(`${where}: review.reviewedAt must be a date (YYYY-MM-DD).`)
    } else if (review.reviewedAt > today) {
      fail(`${where}: review.reviewedAt is in the future.`)
    }
    const edition = documents.find((document) => document.id === review.comparedWith)
    if (!edition) {
      fail(`${where}: review.comparedWith must be the id of a document of src/data/legalDocuments.js.`)
    } else if (edition.verificationStatus !== 'verified') {
      // Never turn an unverified copy into an authenticated source.
      fail(`${where}: ${edition.id} is not a verified official edition; its articles cannot be published.`)
    } else if (!edition.sourcePdfUrl && !edition.sourceUrl) {
      fail(`${where}: ${edition.id} has no official source link.`)
    }
    if (!Number.isInteger(review.page) || review.page < 1) fail(`${where}: review.page (page of the edition) is required to publish.`)
  })
  return errors
}

/**
 * The published part of valid review files: each text with its reviewed
 * articles only, in file order, with nothing the page does not show.
 * Throws with every error found, so a broken file stops the build.
 */
export function publishedArticles(files, { documents, today }) {
  const errors = files.flatMap(({ name, data }) => validateArticleFile(data, { documents, today, name }))
  const slugs = files.map(({ data }) => data?.text?.slug)
  slugs.forEach((slug, index) => {
    if (slugs.indexOf(slug) !== index) errors.push(`${files[index].name}: text.slug "${slug}" is used by another file.`)
  })
  if (errors.length) throw new Error(`Legal article review files are invalid:\n- ${errors.join('\n- ')}`)

  return files
    .map(({ data }) => ({
      slug: data.text.slug,
      title: data.text.title,
      shortTitle: data.text.shortTitle,
      articles: data.articles
        .filter((article) => article.review.status === 'reviewed')
        .map(({ number, heading, text, note, review }) => ({
          number,
          heading: isText(heading) ? heading : null,
          text,
          note: isText(note) ? note : null,
          review: { reviewer: review.reviewer, reviewedAt: review.reviewedAt, comparedWith: review.comparedWith, page: review.page },
        })),
    }))
    .filter((text) => text.articles.length > 0)
}
