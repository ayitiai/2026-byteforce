import { translateNow } from '../../lib/i18n.js'
import { toast } from '../../stores/toast.store.js'
import { ACCEPTED_EXTENSIONS, MAX_FILE_SIZE } from './options.js'

const extensionPattern = new RegExp(`\\.(${ACCEPTED_EXTENSIONS.join('|')})$`, 'i')

export function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`
}

/** Validates files and returns composer attachments ({ id, name, size, type, file, previewUrl }). */
export function toAttachments(fileList) {
  const accepted = []
  for (const file of Array.from(fileList ?? [])) {
    if (!extensionPattern.test(file.name)) {
      toast({
        tone: 'warning',
        title: translateNow('Format non pris en charge'),
        description: translateNow('{name} — formats acceptés : {formats}.', {
          name: file.name,
          formats: ACCEPTED_EXTENSIONS.join(', ').toUpperCase(),
        }),
      })
    } else if (file.size > MAX_FILE_SIZE) {
      toast({
        tone: 'warning',
        title: translateNow('Fichier trop volumineux'),
        description: translateNow('{name} dépasse 20 Mo.', { name: file.name }),
      })
    } else {
      accepted.push({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        type: file.type,
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      })
    }
  }
  return accepted
}

export function releaseAttachments(attachments) {
  attachments.forEach(({ previewUrl }) => previewUrl && URL.revokeObjectURL(previewUrl))
}
