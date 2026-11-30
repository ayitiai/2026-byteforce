import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Markdown from './Markdown.jsx'

describe('Markdown', () => {
  it('renders nothing for empty content', () => {
    const { container } = render(<Markdown content="" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('keeps paragraphs and line breaks readable', () => {
    render(<Markdown content={'Première ligne\nDeuxième ligne\n\nNouveau paragraphe'} />)

    expect(screen.getByText(/Première ligne/)).toBeInTheDocument()
    expect(screen.getByText(/Nouveau paragraphe/)).toBeInTheDocument()
  })

  it('renders bold, italic and inline code', () => {
    const { container } = render(<Markdown content="Le **texte** est *important* et `cité`." />)

    expect(container.querySelector('strong')).toHaveTextContent('texte')
    expect(container.querySelector('em')).toHaveTextContent('important')
    expect(container.querySelector('code')).toHaveTextContent('cité')
  })

  it('renders headings, bullet lists and numbered lists', () => {
    const { container } = render(
      <Markdown content={'## Moyens\n\n- Premier\n- Deuxième\n\n1. Étape un\n2. Étape deux'} />,
    )

    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Moyens')
    expect([...container.querySelectorAll('ul > li')].map((item) => item.textContent)).toEqual(['Premier', 'Deuxième'])
    expect([...container.querySelectorAll('ol > li')].map((item) => item.textContent)).toEqual(['Étape un', 'Étape deux'])
  })

  it('renders fenced code blocks and blockquotes', () => {
    const { container } = render(<Markdown content={'> Citation\n\n```js\nconst x = 1\n```'} />)

    expect(container.querySelector('blockquote')).toHaveTextContent('Citation')
    expect(container.querySelector('pre code')).toHaveTextContent('const x = 1')
  })

  it('renders only http(s) links, with safe rel attributes', () => {
    render(<Markdown content={'Voir [la source](https://example.org/texte).'} />)

    const link = screen.getByRole('link', { name: 'la source' })
    expect(link).toHaveAttribute('href', 'https://example.org/texte')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('keeps the label but drops unsafe or relative links', () => {
    const { container } = render(
      <Markdown content={'[danger](javascript:alert(1)) et [relatif](/admin)'} />,
    )

    expect(container.querySelector('a')).toBeNull()
    expect(screen.getByText(/danger/)).toBeInTheDocument()
    expect(screen.getByText(/relatif/)).toBeInTheDocument()
  })

  it('never interprets raw HTML from the answer', () => {
    const { container } = render(<Markdown content={'<img src=x onerror="alert(1)"> **fin**'} />)

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText(/<img src=x/)).toBeInTheDocument()
    expect(container.querySelector('strong')).toHaveTextContent('fin')
  })
})
