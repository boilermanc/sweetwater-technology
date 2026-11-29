import { createRoot } from 'react-dom/client'
import './trace.css'

async function mount() {
  const area = location.pathname.split('/')[1]
  const Screen = area === 'demo' ? (await import('./Demo.tsx')).default
    : area === 'pilot' ? (await import('./Pilot.tsx')).default
    : (await import('./App.tsx')).App
  createRoot(document.getElementById('root')!).render(<Screen />)
}
void mount()
