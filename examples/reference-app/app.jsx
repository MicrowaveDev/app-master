import { mount, initialPage } from './reader.jsx'

const key = 'reference-reader.page'
mount({
  read: () => Number(localStorage.getItem(key) ?? initialPage),
  write(value) {
    try {
      localStorage.setItem(key, String(value))
    } catch (cause) {
      const error = new Error('Storage write failed', { cause })
      error.userMessage = 'Закладка не сохранена. Проверьте доступ к хранилищу и повторите.'
      throw error
    }
  },
  reset: () => localStorage.removeItem(key)
})
