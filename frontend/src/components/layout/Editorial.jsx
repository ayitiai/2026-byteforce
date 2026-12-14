import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TEAM } from '../../data/team.js'
import { cx } from '../../lib/cx.js'

// Building blocks of the public pages: a hairline, a heading, then text. No
// card: space and type separate the parts (docs/audits/openai-inspired-redesign).

/** Top of an inner page. */
export function PageIntro({ title, lead, children }) {
  return (
    <header className="max-w-3xl">
      <h1 className="ed-title text-fg">{title}</h1>
      {lead && <p className="ed-lead mt-5 text-fg-muted">{lead}</p>}
      {children}
    </header>
  )
}

/** Section: its heading on the left, its content on the right; stacked on small screens. */
export function Section({ id, headingId, title, children, className }) {
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cx('scroll-mt-20 grid gap-x-12 gap-y-6 border-t border-line pt-10 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]', className)}
    >
      <h2 id={headingId} className="ed-heading max-w-md text-fg">{title}</h2>
      <div className="min-w-0 max-w-2xl">{children}</div>
    </section>
  )
}

/** Titles and texts separated by hairlines, instead of a grid of cards. */
export function DefinitionRows({ items }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(({ title, text }) => (
        <div key={title} className="py-5 first:pt-0 last:pb-0">
          <dt className="font-medium text-fg">{title}</dt>
          <dd className="mt-1.5 leading-7 text-fg-muted">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A link that stands alone, with its arrow. */
export function MoreLink({ to, children, className }) {
  return (
    <Link to={to} className={cx('tap group/more gap-1.5 rounded font-medium text-link hover:underline', className)}>
      {children} <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover/more:translate-x-0.5" />
    </Link>
  )
}

/** The founders: official names and titles, nothing invented around them. */
export function TeamList({ className }) {
  return (
    <ul className={cx('divide-y divide-line border-y border-line', className)}>
      {TEAM.map(({ name, role }) => (
        <li key={name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-4">
          <span className="font-medium text-fg">{name}</span>
          <span lang="en" className="text-sm text-fg-muted">{role}</span>
        </li>
      ))}
    </ul>
  )
}
