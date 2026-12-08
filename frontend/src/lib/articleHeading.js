/**
 * Heading of a searchable passage. The demo corpus already names the passage
 * (« Article 28 », « Page PDF 12 … ») and may have no article number, so the
 * number is only prefixed when the label does not already contain it.
 */
export function articleHeading(article, articleWord = 'Article') {
  const number = String(article?.article_number ?? '').trim()
  const title = String(article?.title ?? '').trim()
  if (!number) return title
  if (!title) return `${articleWord} ${number}`
  if (containsNumber(title, number)) return title
  return `${articleWord} ${number} — ${title}`
}

/** True when `title` holds `number` as a whole token (« 1 » is not in « 12 »). */
function containsNumber(title, number) {
  const lowerTitle = title.toLocaleLowerCase()
  const lowerNumber = number.toLocaleLowerCase()
  let index = lowerTitle.indexOf(lowerNumber)
  while (index !== -1) {
    const before = lowerTitle[index - 1] ?? ''
    const after = lowerTitle[index + lowerNumber.length] ?? ''
    if (!/[0-9a-z]/.test(before) && !/[0-9]/.test(after)) return true
    index = lowerTitle.indexOf(lowerNumber, index + 1)
  }
  return false
}
