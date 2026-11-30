import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useToasts } from '../../stores/toast.store.js'
import { MAX_FILE_SIZE } from './options.js'
import { formatFileSize, releaseAttachments, toAttachments } from './attachments.js'

function file(name, size, type = 'application/pdf') {
  return { name, size, type }
}

beforeEach(() => {
  useToasts.setState({ toasts: [] })
  if (!URL.createObjectURL) URL.createObjectURL = () => 'blob:test'
  if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {}
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
})

describe('toAttachments', () => {
  it('accepts supported documents and keeps their metadata', () => {
    const [attachment] = toAttachments([file('contrat.pdf', 2048)])

    expect(attachment).toMatchObject({
      name: 'contrat.pdf',
      size: 2048,
      type: 'application/pdf',
      previewUrl: null,
    })
    expect(attachment.id).toBeTruthy()
    expect(useToasts.getState().toasts).toHaveLength(0)
  })

  it('creates a local preview for images only', () => {
    const [image, document] = toAttachments([
      file('photo.png', 4096, 'image/png'),
      file('notes.txt', 512, 'text/plain'),
    ])

    expect(image.previewUrl).toBe('blob:preview')
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(document.previewUrl).toBeNull()
  })

  it('rejects unsupported formats with a warning toast', () => {
    const accepted = toAttachments([file('archive.exe', 1024, 'application/octet-stream')])

    expect(accepted).toEqual([])
    expect(useToasts.getState().toasts[0]).toMatchObject({
      tone: 'warning',
      title: 'Format non pris en charge',
    })
  })

  it('rejects files above 20 MB with a warning toast', () => {
    const accepted = toAttachments([file('scan.pdf', MAX_FILE_SIZE + 1)])

    expect(accepted).toEqual([])
    expect(useToasts.getState().toasts[0]).toMatchObject({
      tone: 'warning',
      title: 'Fichier trop volumineux',
    })
  })

  it('ignores an empty or missing file list', () => {
    expect(toAttachments()).toEqual([])
    expect(toAttachments([])).toEqual([])
  })
})

describe('attachment helpers', () => {
  it('formats sizes in kilobytes and megabytes', () => {
    expect(formatFileSize(512)).toBe('1 Ko')
    expect(formatFileSize(2048)).toBe('2 Ko')
    expect(formatFileSize(3 * 1024 * 1024)).toBe('3.0 Mo')
  })

  it('revokes every preview URL, including duplicates and missing values', () => {
    releaseAttachments([{ previewUrl: 'blob:a' }, { previewUrl: null }, { previewUrl: 'blob:a' }])

    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })
})
