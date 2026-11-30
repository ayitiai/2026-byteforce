import { ArrowLeft, Check, Minus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useT } from '../../../lib/i18n.js'
import { useResourceItem } from '../../core/hooks.js'
import { PERMISSIONS, ROLE_PERMISSIONS, ROLES } from '../../core/permissions.js'
import ListPage from '../../ui/ListPage.jsx'
import { formatDate } from '../../ui/format.js'
import { DetailList, PageHeader, Panel, QueryBoundary, StatusBadge } from '../../ui/primitives.jsx'
import { statusOptions } from '../../ui/status.js'
import { subscriptionsApi, usersApi } from './api.js'

const roleLabel = (role) => ROLES[role]?.label ?? 'Utilisateur'

export function Users() {
  const t = useT()
  const roleOptions = Object.entries(ROLES).map(([id, { label }]) => [id, t(label)])
  return (
    <ListPage
      title={t('Utilisateurs')}
      description={t('Comptes de la plateforme et membres de l’équipe.')}
      resource={usersApi}
      rowTo={(row) => `/admin/users/${row.id}`}
      filters={[{ key: 'role', label: t('Rôle'), options: roleOptions }, { key: 'status', label: t('Statut'), options: statusOptions('active', 'invited', 'suspended').map(([value, label]) => [value, t(label)]) }]}
      notice={<p className="mb-4 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">{t('L’invitation et la suspension ne sont pas disponibles : le backend expose seulement la consultation des utilisateurs.')}</p>}
      columns={[
        { key: 'name', label: t('Nom') },
        { key: 'email', label: t('Courriel') },
        { key: 'role', label: t('Rôle'), render: (row) => t(roleLabel(row.role)) },
        { key: 'status', label: t('Statut'), render: (row) => <StatusBadge status={row.status} /> },
        { key: 'lastActive', label: t('Dernière activité'), render: (row) => formatDate(row.lastActive) },
      ]}
    />
  )
}

export function UserDetails() {
  const t = useT()
  const { id } = useParams()
  const query = useResourceItem(usersApi, id)

  return (
    <QueryBoundary query={query}>
      {(user) => (
        <>
          <Link to="/admin/users" className="mb-3 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
            <ArrowLeft size={15} aria-hidden="true" /> {t('Utilisateurs')}
          </Link>
          <PageHeader title={user.name} description={user.email} />
          <Panel title={t('Informations')} description={t('Consultation seule; les actions de cycle de vie ne sont pas exposées par le backend.')}>
            <DetailList
              items={[
                { label: t('Rôle'), value: t(roleLabel(user.role)) },
                { label: t('Statut'), value: <StatusBadge status={user.status} /> },
                { label: t('Créé le'), value: formatDate(user.createdAt) },
                { label: t('Dernière activité'), value: formatDate(user.lastActive) },
              ]}
            />
          </Panel>
        </>
      )}
    </QueryBoundary>
  )
}

export function Roles() {
  const t = useT()
  return (
    <>
      <PageHeader title={t('Rôles')} description={t('Référentiel statique du frontend; aucune API de gestion des rôles n’est exposée.')} />
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(ROLES).map(([id, { label }]) => (
          <Panel key={id} title={t(label)}>
            <p className="text-sm text-fg-muted">{ROLE_PERMISSIONS[id].length} {t('permissions sur')} {Object.keys(PERMISSIONS).length}</p>
          </Panel>
        ))}
      </div>
    </>
  )
}

export function Permissions() {
  const t = useT()
  const roles = Object.entries(ROLES)
  return (
    <>
      <PageHeader title={t('Permissions')} description={t('Matrice indicative de navigation; les permissions effectives sont contrôlées par le backend et ne sont pas exposées par une API.')}/>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-160 text-left text-sm">
          <caption className="sr-only">{t('Permissions')}</caption>
          <thead>
            <tr className="border-b border-line text-xs text-fg-muted">
              <th scope="col" className="px-4 py-3 font-medium">{t('Permission')}</th>
              {roles.map(([id, { label }]) => <th key={id} scope="col" className="px-3 py-3 text-center font-medium">{t(label)}</th>)}
            </tr>
          </thead>
          <tbody>
            {Object.entries(PERMISSIONS).map(([permission, label]) => (
              <tr key={permission} className="border-b border-line last:border-0">
                <th scope="row" className="px-4 py-2.5 font-normal text-fg">{t(label)}</th>
                {roles.map(([role]) => {
                  const allowed = ROLE_PERMISSIONS[role].includes(permission)
                  return (
                    <td key={role} className="px-3 py-2.5 text-center">
                      {allowed
                        ? <Check size={16} className="mx-auto text-success" aria-label={t('Autorisé')} />
                        : <Minus size={16} className="mx-auto text-fg-subtle" aria-label={t('Non autorisé')} />}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function Subscriptions() {
  const t = useT()
  return (
    <ListPage
      title={t('Abonnements')}
      description={t('Formules des comptes.')}
      resource={subscriptionsApi}
      filters={[{ key: 'plan', label: t('Formule'), options: [['Standard', 'Standard'], ['Pro', 'Pro']] }]}
      columns={[
        { key: 'account', label: t('Compte') },
        { key: 'plan', label: t('Formule') },
        { key: 'status', label: t('Statut'), render: (row) => <StatusBadge status={row.status} /> },
        { key: 'renewsAt', label: t('Renouvellement'), render: (row) => formatDate(row.renewsAt) },
      ]}
    />
  )
}
