import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'
import ResourceCard from './ResourceCard.jsx'

const resource = {
  id: 'r1',
  title: 'Le Moniteur',
  description: 'Journal officiel.',
  country: 'HT',
  region: null,
  domains: [],
  type: 'law',
  languages: ['fr'],
  organization: 'Imprimerie nationale',
  url: 'https://example.org/moniteur',
  publishedAt: null,
  checkedAt: null,
  status: 'validated',
}

beforeEach(() => {
  localStorage.clear()
  usePreferences.setState({ ...PREFERENCE_DEFAULTS })
})

describe('ResourceCard', () => {
  it('renders an external link with safe rel attributes', () => {
    render(<ResourceCard resource={resource} />)

    const link = screen.getByRole('link', { name: /Consulter la ressource/ })
    expect(link).toHaveAttribute('href', 'https://example.org/moniteur')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('renders the secondary link only when it is a safe http(s) URL', () => {
    const { rerender } = render(
      <ResourceCard resource={{ ...resource, secondaryUrl: 'https://example.org/second', secondaryLabel: 'Autre accès' }} />,
    )
    expect(screen.getByRole('link', { name: /Autre accès/ })).toHaveAttribute('href', 'https://example.org/second')

    rerender(<ResourceCard resource={{ ...resource, secondaryUrl: 'javascript:alert(1)', secondaryLabel: 'Autre accès' }} />)
    expect(screen.queryByText('Autre accès')).not.toBeInTheDocument()
  })

  it('never links to a non-http(s) URL', () => {
    render(<ResourceCard resource={{ ...resource, url: 'javascript:alert(1)' }} />)

    expect(screen.queryByRole('link', { name: /Consulter la ressource/ })).not.toBeInTheDocument()
    expect(screen.getByText('Consulter la ressource')).toBeInTheDocument()
  })
})
