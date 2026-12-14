import { ArrowLeft, ArrowRight, BookOpenCheck, ClipboardList, Compass, PenLine, ScanSearch } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import { SKILL_CATEGORIES, SKILLS } from '../data/skills.js'
import { useT } from '../lib/i18n.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const CATEGORY_ICONS = { discover: Compass, write: PenLine, analyze: ScanSearch, procedures: ClipboardList }

function SkillList() {
  const t = useT()
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <p className="text-fg-muted">{t('Des guides pratiques pour rédiger, analyser et préparer vos démarches avec JuriPredict.')}</p>
      {SKILL_CATEGORIES.map(({ id, label }) => {
        const Icon = CATEGORY_ICONS[id]
        return (
          <section key={id} aria-labelledby={`skills-${id}`}>
            <h2 id={`skills-${id}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-fg">
              <Icon size={16} aria-hidden="true" className="text-link" /> {t(label)}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {SKILLS.filter((skill) => skill.category === id).map((skill) => (
                <li key={skill.id}>
                  <Link
                    to={`/skills/${skill.id}`}
                    className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-primary/50 hover:bg-hover active:bg-surface-2"
                  >
                    <span className="font-medium text-fg">{t(skill.title)}</span>
                    <span className="mt-1 text-sm leading-relaxed text-fg-muted">{t(skill.summary)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function SkillDetail({ skill }) {
  const t = useT()
  const navigate = useNavigate()
  const prompt = t(skill.prompt)

  return (
    <article className="mx-auto max-w-2xl">
      <Link to="/skills" className="tap gap-1.5 text-sm font-medium text-fg-muted hover:text-fg">
        <ArrowLeft size={15} aria-hidden="true" /> {t('Tous les guides')}
      </Link>
      <h2 className="mt-4 text-2xl font-semibold tracking-tight text-fg">{t(skill.title)}</h2>
      <p className="mt-1 text-fg-muted">{t(skill.summary)}</p>

      <ol className="mt-6 space-y-3">
        {skill.steps.map((step, index) => (
          <li key={step} className="flex gap-3 text-fg">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-link">
              {index + 1}
            </span>
            <span className="leading-relaxed">{t(step)}</span>
          </li>
        ))}
      </ol>

      <section aria-labelledby="skill-prompt" className="mt-7 rounded-2xl border border-line bg-surface-2 p-4">
        <h3 id="skill-prompt" className="text-sm font-semibold text-fg">{t('Modèle de question')}</h3>
        <p className="mt-2 leading-relaxed text-fg">{prompt}</p>
        <p className="mt-2 text-xs text-fg-muted">{t('Remplacez les passages entre crochets avant d’envoyer.')}</p>
        <Button variant="primary" className="mt-4" onClick={() => navigate('/assistant', { state: { prompt } })}>
          {t('Essayer dans l’assistant')} <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </section>
    </article>
  )
}

export default function SkillsPage() {
  const t = useT()
  useDocumentTitle(t('Guides'))
  const { skillId } = useParams()
  if (!skillId) return <SkillList />

  const skill = SKILLS.find(({ id }) => id === skillId)
  if (skill) return <SkillDetail skill={skill} />
  return (
    <EmptyState
      icon={BookOpenCheck}
      title={t('Guide introuvable')}
      action={<Link to="/skills" className="font-medium text-link hover:underline">{t('Tous les guides')}</Link>}
    />
  )
}
