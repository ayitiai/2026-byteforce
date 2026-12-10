import { useState } from 'react'
import { useT } from '../../lib/i18n.js'

export default function ScenarioTabs({ scenarios = [] }) {
  const t = useT()
  const [activeIndex, setActiveIndex] = useState(0)

  if (scenarios.length === 0) return null

  const selectedIndex = Math.min(activeIndex, scenarios.length - 1)

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div
        role="tablist"
        aria-label={t('Scénarios d’analyse')}
        className="flex flex-wrap gap-1 border-b border-line px-3 pt-3"
      >
        {scenarios.map((scenario, index) => (
          <button
            key={`${scenario.title}-${index}`}
            id={`scenario-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={selectedIndex === index}
            aria-controls="scenario-panel"
            onClick={() => setActiveIndex(index)}
            className={`rounded-t-lg px-4 py-2 text-sm transition ${
              selectedIndex === index
                ? 'border-b-2 border-primary font-semibold text-link'
                : 'text-fg-muted hover:bg-hover'
            }`}
          >
            {scenario.title}
          </button>
        ))}
      </div>
      <p
        id="scenario-panel"
        role="tabpanel"
        aria-labelledby={`scenario-tab-${selectedIndex}`}
        className="min-h-24 p-5 text-sm leading-6 text-fg"
      >
        {scenarios[selectedIndex].description}
      </p>
    </div>
  )
}
