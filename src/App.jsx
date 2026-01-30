import { useState, useEffect } from 'react'
import './App.css'
import ComponentSelection from './ComponentSelection'

function getSubscribeStateFromUrl() {
  const pathname = window.location.pathname
  const params = new URLSearchParams(window.location.search)
  const email = params.get('email') || ''
  const onSubscribe = pathname === '/subscribe' && email
  return { onSubscribe, email: email.trim() }
}

function useSubscribeFromUrl() {
  const [state, setState] = useState(() => getSubscribeStateFromUrl())

  useEffect(() => {
    const onPopState = () => setState(getSubscribeStateFromUrl())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return state
}

const STATUS_OPERATIONAL = 'Operational'

const TAB_EMAIL = 'email'

function SubscribeModal({ isOpen, onClose, onSubscribeEmail }) {
  const [activeTab, setActiveTab] = useState(TAB_EMAIL)
  const [email, setEmail] = useState('')

  if (!isOpen) return null

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (email.trim()) {
      onSubscribeEmail(email.trim())
      onClose()
    }
  }

  return (
    <div className="subscribe-overlay" onClick={handleOverlayClick} role="dialog" aria-modal="true" aria-labelledby="subscribe-modal-title">
      <div className="subscribe-modal">
        <div className="subscribe-modal-tabs">
          <button
            type="button"
            className={`subscribe-tab-icon ${activeTab === TAB_EMAIL ? 'active' : ''}`}
            onClick={() => setActiveTab(TAB_EMAIL)}
            title="Email"
            aria-pressed={activeTab === TAB_EMAIL}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </button>
          <button type="button" className="subscribe-tab-icon" title="SMS" aria-pressed="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
              <line x1="12" y1="18" x2="12.01" y2="18" />
            </svg>
          </button>
          <button type="button" className="subscribe-tab-icon" title="Slack" aria-pressed="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521v2.521H8.834a2.528 2.528 0 0 1-2.521-2.521A2.528 2.528 0 0 1 8.834 6.313zM18.956 8.834a2.528 2.528 0 0 1 2.521-2.521 2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521h-2.521V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.521 2.523 2.528 2.528 0 0 1-2.521 2.52 2.527 2.527 0 0 1-2.521-2.52v-2.521h2.521zM15.165 17.688a2.527 2.527 0 0 1-2.521-2.523 2.526 2.526 0 0 1 2.521-2.52h2.521v2.52a2.528 2.528 0 0 1-2.521 2.523z" />
            </svg>
          </button>
          <button type="button" className="subscribe-tab-icon" title="Chat" aria-pressed="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </button>
          <button type="button" className="subscribe-tab-icon" title="RSS" aria-pressed="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 11a9 9 0 0 1 9 9" />
              <path d="M4 4a16 16 0 0 1 16 16" />
              <circle cx="5" cy="19" r="1" />
            </svg>
          </button>
          <button type="button" className="subscribe-tab-close" onClick={onClose} title="Close" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {activeTab === TAB_EMAIL && (
          <div className="subscribe-modal-content">
            <p id="subscribe-modal-title" className="subscribe-instruction">
              Get email notifications whenever we <strong>create</strong>, <strong>update</strong> or <strong>resolve</strong> an incident.
            </p>
            <form onSubmit={handleSubmit} className="subscribe-form">
              <label htmlFor="subscribe-email" className="subscribe-label">Email address:</label>
              <input
                id="subscribe-email"
                type="email"
                className="subscribe-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder=""
                required
              />
              <button type="submit" className="subscribe-submit">Subscribe via email</button>
            </form>
            <p className="subscribe-disclaimer">
              By subscribing you agree to our <a href="#privacy">Privacy Policy</a>. This site is protected by reCAPTCHA and the Google <a href="#privacy">Privacy Policy</a> and <a href="#terms">Terms of Service</a> apply.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

const services = [
  {
    id: 'esignature',
    name: 'eSignature',
    status: STATUS_OPERATIONAL,
    uptimePercent: 99.96,
    uptimeDays: 90,
  },
  {
    id: 'clm',
    name: 'CLM',
    status: STATUS_OPERATIONAL,
    uptimePercent: 99.99,
    uptimeDays: 90,
  },
]

function UptimeBar({ percent, days }) {
  const filledWidth = Math.min(100, Math.max(0, percent))
  return (
    <div className="uptime-bar" title={`${percent}% uptime over the past ${days} days`}>
      <div
        className="uptime-bar-fill"
        style={{ width: `${filledWidth}%` }}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  )
}

function ServiceRow({ service }) {
  return (
    <div className="service-row" key={service.id}>
      <div className="service-info">
        <span className="service-name">{service.name}</span>
        <span className="service-status status-operational">{service.status}</span>
      </div>
      <div className="service-uptime">
        <UptimeBar percent={service.uptimePercent} days={service.uptimeDays} />
        <div className="uptime-meta">
          <span className="uptime-label">{service.uptimeDays} days ago</span>
          <span className="uptime-value">{service.uptimePercent}% uptime</span>
          <span className="uptime-label">Today</span>
        </div>
      </div>
    </div>
  )
}

function App() {
  const { onSubscribe: urlOnSubscribe, email: urlEmail } = useSubscribeFromUrl()
  const [subscribeOpen, setSubscribeOpen] = useState(false)
  const [view, setView] = useState(urlOnSubscribe ? 'component-selection' : 'status')
  const [componentSelectionEmail, setComponentSelectionEmail] = useState(urlEmail)

  // Keep state in sync with URL (e.g. after refresh or popstate)
  useEffect(() => {
    if (urlOnSubscribe && urlEmail) {
      setView('component-selection')
      setComponentSelectionEmail(urlEmail)
    } else {
      setView('status')
      setComponentSelectionEmail('')
    }
  }, [urlOnSubscribe, urlEmail])

  const handleSubscribeEmail = (email) => {
    const path = `/subscribe?email=${encodeURIComponent(email)}`
    window.history.pushState({}, '', path)
    setComponentSelectionEmail(email)
    setView('component-selection')
  }

  const handleBackFromComponentSelection = () => {
    window.history.pushState({}, '', '/')
    setView('status')
    setComponentSelectionEmail('')
  }

  if (view === 'component-selection') {
    return (
      <ComponentSelection
        email={componentSelectionEmail}
        onBack={handleBackFromComponentSelection}
        onSaved={() => {}}
      />
    )
  }

  return (
    <div className="status-page">
      <header className="status-header">
        <nav className="status-nav">
          <a href="#support">Support</a>
          <a href="#history">History</a>
          <button type="button" className="status-nav-subscribe" onClick={() => setSubscribeOpen(true)}>Subscribe</button>
        </nav>
      </header>

      <SubscribeModal
        isOpen={subscribeOpen}
        onClose={() => setSubscribeOpen(false)}
        onSubscribeEmail={handleSubscribeEmail}
      />

      <main className="status-main">
        <h1 className="status-title">All Systems Operational</h1>
        <p className="status-subtitle">
          This page shows the status of our systems and services.
        </p>

        <section className="uptime-section">
          <h2 className="section-title">Uptime over the past 90 days</h2>
          <div className="services-list">
            {services.map((service) => (
              <ServiceRow key={service.id} service={service} />
            ))}
          </div>
        </section>

        <section className="about-section">
          <h2 className="section-title">About This Site</h2>
          <p>
            This page shows the status of our global systems and services. Each
            service displays its current status and historical uptime.
          </p>
        </section>
      </main>

      <footer className="status-footer">
        <p>Powered by Status Page</p>
      </footer>
    </div>
  )
}

export default App
