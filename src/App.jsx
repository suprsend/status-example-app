import { useState, useEffect } from 'react'
import { MdEmail, MdSms, MdVideoCall } from 'react-icons/md'
import { SiSlack } from 'react-icons/si'
import { HiOutlineXMark } from 'react-icons/hi2'
import './App.css'
import ComponentSelection from './ComponentSelection'
import ReportIncidentModal from './ReportIncidentModal'

function getSubscribeStateFromUrl() {
  const pathname = window.location.pathname
  const params = new URLSearchParams(window.location.search)
  const email = (params.get('email') || '').trim()
  const sms = (params.get('sms') || '').trim()
  const onSubscribe = pathname === '/subscribe' && (email || sms)
  return { onSubscribe, email, sms }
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
const TAB_SMS = 'sms'

const SMS_COUNTRY_OPTIONS = [
  { value: '91', label: 'India (+91)' },
  { value: '1', label: 'United States (+1)' },
  { value: 'other', label: 'Other (enter with +country code)' },
]

/** Normalize phone to E.164 using selected country code (91, 1, or 'other'). */
function normalizePhone(value, countryCode) {
  let digits = value.replace(/\D/g, '')
  if (digits.length === 0) return ''
  if (countryCode === 'other') {
    if (!value.trim().startsWith('+')) return ''
    return `+${digits}`
  }
  // India (+91): 10-digit mobile (starts with 6–9); strip leading 0 if present
  if (countryCode === '91') {
    if (digits.startsWith('0')) digits = digits.replace(/^0+/, '')
    if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`
    if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
    if (digits.startsWith('91')) return `+${digits}`
    return `+91${digits}`
  }
  // US (+1): 10 digits or 1 + 10 digits
  if (countryCode === '1') {
    if (digits.length === 10 && digits[0] !== '0') return `+1${digits}`
    if (digits.length === 11 && digits[0] === '1') return `+${digits}`
    return `+1${digits}`
  }
  return `+${digits}`
}

function SubscribeModal({ isOpen, onClose, onSubscribeEmail, onSubscribeSms }) {
  const [activeTab, setActiveTab] = useState(TAB_EMAIL)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [smsCountry, setSmsCountry] = useState('91')
  const [smsError, setSmsError] = useState(null)

  if (!isOpen) return null

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  const handleEmailSubmit = (e) => {
    e.preventDefault()
    if (email.trim()) {
      onSubscribeEmail(email.trim())
      onClose()
    }
  }

  const handleSmsSubmit = (e) => {
    e.preventDefault()
    setSmsError(null)
    const raw = phone.trim()
    if (!raw) return
    const normalized = normalizePhone(raw, smsCountry)
    if (smsCountry === 'other' && !raw.startsWith('+')) {
      setSmsError('For Other, please enter the number with + and country code (e.g. +44 7700 900000).')
      return
    }
    if (normalized) {
      onSubscribeSms(normalized)
      onClose()
    } else {
      setSmsError('Please enter a valid phone number.')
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
            <MdEmail size={22} aria-hidden />
          </button>
          <button
            type="button"
            className={`subscribe-tab-icon ${activeTab === TAB_SMS ? 'active' : ''}`}
            onClick={() => setActiveTab(TAB_SMS)}
            title="SMS"
            aria-pressed={activeTab === TAB_SMS}
          >
            <MdSms size={22} aria-hidden />
          </button>
          <button type="button" className="subscribe-tab-icon" title="Slack" aria-pressed="false">
            <SiSlack size={22} aria-hidden />
          </button>
          <button type="button" className="subscribe-tab-icon" title="Microsoft Teams" aria-pressed="false">
            <MdVideoCall size={22} aria-hidden />
          </button>
          <button type="button" className="subscribe-tab-close" onClick={onClose} title="Close" aria-label="Close">
            <HiOutlineXMark size={22} aria-hidden />
          </button>
        </div>

        {activeTab === TAB_EMAIL && (
          <div className="subscribe-modal-content">
            <p id="subscribe-modal-title" className="subscribe-instruction">
              Get email notifications whenever we <strong>create</strong>, <strong>update</strong> or <strong>resolve</strong> an incident.
            </p>
            <form onSubmit={handleEmailSubmit} className="subscribe-form">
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

        {activeTab === TAB_SMS && (
          <div className="subscribe-modal-content">
            <p id="subscribe-modal-title-sms" className="subscribe-instruction">
              Get SMS notifications whenever we <strong>create</strong>, <strong>update</strong> or <strong>resolve</strong> an incident.
            </p>
            <form onSubmit={handleSmsSubmit} className="subscribe-form">
              <label htmlFor="subscribe-country" className="subscribe-label">Country</label>
              <select
                id="subscribe-country"
                className="subscribe-input subscribe-select"
                value={smsCountry}
                onChange={(e) => setSmsCountry(e.target.value)}
                aria-label="Country code"
              >
                {SMS_COUNTRY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <label htmlFor="subscribe-phone" className="subscribe-label">
                {smsCountry === 'other' ? 'Phone number (with + and country code)' : 'Phone number'}
              </label>
              <input
                id="subscribe-phone"
                type="tel"
                className="subscribe-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={smsCountry === '91' ? '98765 43210' : smsCountry === '1' ? '234 567 8900' : '+44 7700 900000'}
                required
              />
              {smsError && <p className="subscribe-error" role="alert">{smsError}</p>}
              <button type="submit" className="subscribe-submit">Subscribe via SMS</button>
            </form>
            <p className="subscribe-disclaimer">
              By subscribing you agree to our <a href="#privacy">Privacy Policy</a>. Message and data rates may apply.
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
  const { onSubscribe: urlOnSubscribe, email: urlEmail, sms: urlSms } = useSubscribeFromUrl()
  const [subscribeOpen, setSubscribeOpen] = useState(false)
  const [reportIncidentOpen, setReportIncidentOpen] = useState(false)
  const [view, setView] = useState(urlOnSubscribe ? 'component-selection' : 'status')
  const [componentSelectionEmail, setComponentSelectionEmail] = useState(urlEmail)
  const [componentSelectionSms, setComponentSelectionSms] = useState(urlSms)

  // Keep state in sync with URL (e.g. after refresh or popstate)
  useEffect(() => {
    if (urlOnSubscribe && (urlEmail || urlSms)) {
      setView('component-selection')
      setComponentSelectionEmail(urlEmail)
      setComponentSelectionSms(urlSms)
    } else {
      setView('status')
      setComponentSelectionEmail('')
      setComponentSelectionSms('')
    }
  }, [urlOnSubscribe, urlEmail, urlSms])

  const handleSubscribeEmail = (email) => {
    const path = `/subscribe?email=${encodeURIComponent(email)}`
    window.history.pushState({}, '', path)
    setComponentSelectionEmail(email)
    setComponentSelectionSms('')
    setView('component-selection')
  }

  const handleSubscribeSms = (phone) => {
    const path = `/subscribe?sms=${encodeURIComponent(phone)}`
    window.history.pushState({}, '', path)
    setComponentSelectionEmail('')
    setComponentSelectionSms(phone)
    setView('component-selection')
  }

  const handleBackFromComponentSelection = () => {
    window.history.pushState({}, '', '/')
    setView('status')
    setComponentSelectionEmail('')
    setComponentSelectionSms('')
  }

  if (view === 'component-selection') {
    return (
      <ComponentSelection
        email={componentSelectionEmail}
        sms={componentSelectionSms}
        onBack={handleBackFromComponentSelection}
        onSaved={() => {}}
      />
    )
  }

  return (
    <div className="status-page">
      <header className="status-header">
        <nav className="status-nav">
          <div className="status-nav-left">
            <a href="#support">Support</a>
            <a href="#history">History</a>
            <button type="button" className="status-nav-subscribe" onClick={() => setSubscribeOpen(true)}>Subscribe</button>
          </div>
          <div className="status-nav-right">
            <button type="button" className="status-nav-report" onClick={() => setReportIncidentOpen(true)}>Report incident</button>
          </div>
        </nav>
      </header>

      <ReportIncidentModal isOpen={reportIncidentOpen} onClose={() => setReportIncidentOpen(false)} />

      <SubscribeModal
        isOpen={subscribeOpen}
        onClose={() => setSubscribeOpen(false)}
        onSubscribeEmail={handleSubscribeEmail}
        onSubscribeSms={handleSubscribeSms}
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
        <a href="https://suprsend.com" target="_blank" rel="noopener noreferrer" className="powered-by-link">
          Powered by SuprSend
        </a>
      </footer>
    </div>
  )
}

export default App
