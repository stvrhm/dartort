import { createRoot } from 'remix/component'
import { App } from './ui/app.tsx'

createRoot(document.getElementById('app')!).render(
  <App storage={localStorage} languages={navigator.languages} />,
)
