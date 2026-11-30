import { Link, useNavigate } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'

/**
 * Table on wide screens, stacked cards on small ones.
 * columns: [{ key, label, render?(row) }]. The first column is the row title.
 */
export default function DataTable({ columns, rows, rowTo, actions, caption }) {
  const t = useT()
  const navigate = useNavigate()
  const value = (column, row) => (column.render ? column.render(row) : row[column.key]) ?? '—'
  const [first, ...rest] = columns

  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{t(caption)}</caption>
          <thead>
            <tr className="border-b border-line text-xs text-fg-muted">
              {columns.map(({ key, label }) => <th key={key} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{t(label)}</th>)}
              {actions && <th scope="col" className="px-4 py-3"><span className="sr-only">{t('Actions')}</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={rowTo ? () => navigate(rowTo(row)) : undefined}
                className={`border-b border-line last:border-0 ${rowTo ? 'cursor-pointer hover:bg-surface-2' : ''}`}
              >
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3 align-middle text-fg">
                    {rowTo && column === first ? (
                      <Link to={rowTo(row)} onClick={(event) => event.stopPropagation()} className="font-medium hover:underline">{value(column, row)}</Link>
                    ) : (
                      value(column, row)
                    )}
                  </td>
                ))}
                {actions && (
                  <td className="px-4 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                    <div className="flex justify-end gap-1.5">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-line bg-surface p-4">
            <button
              type="button"
              disabled={!rowTo}
              onClick={rowTo ? () => navigate(rowTo(row)) : undefined}
              className="block w-full text-left font-medium text-fg"
            >
              {value(first, row)}
            </button>
            <dl className="mt-2 space-y-1.5 text-sm">
              {rest.map((column) => (
                <div key={column.key} className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-xs text-fg-muted">{t(column.label)}</dt>
                  <dd className="min-w-0 text-right text-fg">{value(column, row)}</dd>
                </div>
              ))}
            </dl>
            {actions && <div className="mt-3 flex flex-wrap gap-1.5">{actions(row)}</div>}
          </li>
        ))}
      </ul>
    </>
  )
}
