import { useAdminAccess } from '../core/access.js'

/** Hides its children without the permission. The API must refuse the action too. */
export default function Can({ permission, children, fallback = null }) {
  const { can } = useAdminAccess()
  return can(permission) ? children : fallback
}
