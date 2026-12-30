import React from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewStudio } from '@microwavedev/app-master/studio'
import '@microwavedev/app-master/studio.css'

// Immutable synthetic snapshots are implemented by the preview adapter.
const history = new URLSearchParams(location.search).has('versions') ? {
  defaultVersion: 'v4',
  versions: [
    { id: 'v2', at: '2026-10-10T10:00:00+02:00', status: 'archived', snapshot: 'reader-cover-card' },
    { id: 'v3', at: '2026-11-18T16:30:00+01:00', status: 'proposed', snapshot: 'reader-cover-wide' },
    { id: 'v4', at: '2026-12-01T10:15:00Z', status: 'current', snapshot: 'reader-cover-inline' },
    { id: 'v1', status: 'archived' },
  ],
} : {}
const designVariants = new URLSearchParams(location.search).has('design') || history.versions ? {
  groups: [
    { id: 'book', label: 'Книга', baseline: 'cover', options: [
      { id: 'cover', label: 'Обложка', status: 'current', ...history },
      { id: 'compact', label: 'Строка', status: 'proposed' },
      { id: 'center', label: 'По центру', status: 'proposed' },
      { id: 'old', label: 'Карточка', status: 'archived' },
    ] },
    { id: 'actions', label: 'Форма', component: 'Bookmark', screens: ['edit'], baseline: 'stack',
      options: [
        { id: 'stack', label: 'Столбец', status: 'current' },
        { id: 'row', label: 'В ряд', status: 'proposed' },
      ] },
  ],
  states: [
    { id: 'open', label: 'Ввод', screens: ['edit'] },
    { id: 'selected', label: 'Страница 140', screens: ['edit'] },
    { id: 'recovery', label: 'Ошибка ввода', screens: ['edit'] },
  ],
} : undefined

const filters = new URLSearchParams(location.search).has('filters') ? [
  { label: 'Чтение', ids: ['book', 'edit'] },
  { label: 'Закладка', variants: [
    { label: 'Ввод', ids: ['edit'] },
    { label: 'Итог', ids: ['saved'] },
  ] },
] : undefined

createRoot(document.getElementById('root')).render(
  <ReviewStudio designVariants={designVariants} filters={filters} allowApproval={import.meta.env.PROD} project="reference-reader" revision={__REVISION__} title="Закладка"
    storageKey={history.versions ? 'reference-reader.versions' : 'reference-reader.feedback'} fileName="reader-feedback.json" src="./mock.html?studio" />
)
