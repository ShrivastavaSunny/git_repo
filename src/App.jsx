import { useEffect, useState } from 'react'
import './App.css'
import HomeCarePlan from './features/agent/HomeCarePlan.jsx'
import DiscoveryEngine from './features/discovery/DiscoveryEngine.jsx'

function getRoute() {
  return window.location.hash === '#/discovery' ? 'discovery' : 'plan'
}

export default function App() {
  const [route, setRoute] = useState(getRoute)

  useEffect(() => {
    const updateRoute = () => setRoute(getRoute())
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  return (
    <main>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <nav aria-label="Primary navigation">
        <a className={route === 'plan' ? 'active' : ''} href="#/plan" aria-current={route === 'plan' ? 'page' : undefined}>Home Care Plan</a>
        <a className={route === 'discovery' ? 'active' : ''} href="#/discovery" aria-current={route === 'discovery' ? 'page' : undefined}>Discovery Engine</a>
        <a href="./evidence.html" target="_blank" rel="noreferrer">Evidence Log</a>
        <a href="./deck.html" target="_blank" rel="noreferrer">Deck</a>
      </nav>
      <div id="main-content" tabIndex="-1">
        {route === 'plan' ? <HomeCarePlan /> : <DiscoveryEngine />}
      </div>
    </main>
  )
}
