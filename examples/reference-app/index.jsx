import React from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewStudio } from '@microwavedev/app-master/studio'
import '@microwavedev/app-master/studio.css'

const filters = new URLSearchParams(location.search).has('filters') ? [
  { label: 'Чтение', ids: ['book', 'edit'] },
  { label: 'Закладка', variants: [
    { label: 'Ввод', ids: ['edit'] },
    { label: 'Итог', ids: ['saved'] },
  ] },
] : undefined

createRoot(document.getElementById('root')).render(
  <ReviewStudio filters={filters} allowApproval={import.meta.env.PROD} project="reference-reader" revision={__REVISION__} title="Закладка"
    storageKey="reference-reader.feedback" fileName="reader-feedback.json" src="./mock.html?studio" />
)
