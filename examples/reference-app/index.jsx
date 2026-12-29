import React from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewStudio } from '@microwavedev/app-master/studio'
import '@microwavedev/app-master/studio.css'

createRoot(document.getElementById('root')).render(
  <ReviewStudio allowApproval={import.meta.env.PROD} project="reference-reader" revision={__REVISION__} title="Закладка"
    storageKey="reference-reader.feedback" fileName="reader-feedback.json" src="./mock.html?studio" />
)
