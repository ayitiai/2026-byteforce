import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useT } from '../../lib/i18n.js'
import { formatNumber } from './format.js'
import { Panel } from './primitives.jsx'

const AXIS = { stroke: 'var(--jp-fg-subtle)', fontSize: 11, tickLine: false, axisLine: false }

function ChartTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs text-fg shadow-pop">
      <p className="text-fg-muted">{label}</p>
      <p className="font-semibold tabular-nums">{formatNumber(payload[0].value)}{unit ? ` ${unit}` : ''}</p>
    </div>
  )
}

/**
 * One measure per chart (never two y-scales). `type`: 'line' for change over
 * time, 'bar' for comparing categories. A data table is always available.
 */
export default function ChartPanel({ title, description, data, xKey, yKey, type = 'line', unit, valueLabel, color = 'var(--jp-chart-1)' }) {
  const t = useT()
  const Chart = type === 'bar' ? BarChart : LineChart

  return (
    <Panel title={title} description={description}>
      <div className="h-56" role="img" aria-label={t(title)}>
        <ResponsiveContainer width="100%" height="100%">
          <Chart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--jp-line)" />
            <XAxis dataKey={xKey} {...AXIS} minTickGap={24} />
            <YAxis {...AXIS} width={56} tickFormatter={formatNumber} />
            <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: 'var(--jp-line-strong)', fill: 'var(--jp-hover)' }} />
            {type === 'bar' ? (
              <Bar dataKey={yKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
            ) : (
              <Line dataKey={yKey} stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs text-fg-muted">
        <summary className="cursor-pointer">{t('Voir les données')}</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr><th scope="col" className="py-1 font-medium">{t('Période ou catégorie')}</th><th scope="col" className="py-1 font-medium">{t(valueLabel ?? title)}</th></tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row[xKey]} className="border-t border-line">
                <td className="py-1">{row[xKey]}</td>
                <td className="py-1 tabular-nums text-fg">{formatNumber(row[yKey])}{unit ? ` ${unit}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Panel>
  )
}
