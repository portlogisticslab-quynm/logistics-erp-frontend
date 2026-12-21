import {t} from './i18n'

// Document upload rules, kept in step with the backend (app/services/storage.py, MAX_UPLOAD_MB).
export const MAX_UPLOAD_MB = 20
export const ACCEPTED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.xlsx', '.xls', '.csv', '.docx', '.doc', '.txt']
export const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.join(',')

/** A message when the file would be refused, so the user does not wait for the upload to find out. */
export function checkUpload(file: File): string | null {
  const dot = file.name.lastIndexOf('.')
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : ''
  if (!ACCEPTED_EXTENSIONS.includes(ext)) {
    return t('This file type is not accepted. Use PDF, image (PNG, JPG, WEBP), Excel (XLSX, XLS, CSV), Word (DOCX, DOC) or TXT.')
  }
  if (file.size === 0) return t('The file is empty.')
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return t('The file is larger than {mb} MB.', {mb: MAX_UPLOAD_MB})
  return null
}
