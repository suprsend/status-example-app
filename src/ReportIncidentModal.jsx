import { useState, useEffect } from 'react'
import './ReportIncidentModal.css'

const API_BASE = import.meta.env.VITE_API_BASE || '/api'

export default function ReportIncidentModal({ isOpen, onClose }) {
  const [sections, setSections] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedSlug, setSelectedSlug] = useState('')
  const [triggering, setTriggering] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    if (!isOpen) return
    setSelectedSlug('')
    setMessage(null)
    setLoading(true)
    let cancelled = false
    fetch(`${API_BASE}/categories`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return
        setSections(data.sections || [])
      })
      .catch(() => {
        if (!cancelled) setSections([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [isOpen])

  const allCategories = sections.flatMap((s) => s.categories || [])
  const triggerOptions = [
    ...sections.map((s) => ({ slug: s.slug, name: s.name })),
    ...allCategories.map((c) => ({ slug: c.slug, name: c.name })),
  ]

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!selectedSlug) return
    setTriggering(true)
    setMessage(null)
    try {
      const res = await fetch(`${API_BASE}/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objectId: selectedSlug }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || `Trigger failed: ${res.status}`)
      setMessage('Notification sent. Check your email for the alert.')
      onClose()
      setSelectedSlug('')
    } catch (err) {
      setMessage(err.message || 'Trigger failed.')
    } finally {
      setTriggering(false)
    }
  }

  if (!isOpen) return null

  return (
    <div
      className="report-incident-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-incident-title"
    >
      <div className="report-incident-modal">
        <h3 id="report-incident-title" className="report-incident-title">Report incident</h3>
        <p className="report-incident-desc">Select a category to send a test notification to its subscribers.</p>
        <form onSubmit={handleSubmit}>
          <select
            className="report-incident-select"
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            aria-label="Category or section"
            disabled={loading}
          >
            <option value="">
              {loading ? 'Loading categories…' : 'Select category or section…'}
            </option>
            {triggerOptions.map((o) => (
              <option key={o.slug} value={o.slug}>{o.name}</option>
            ))}
          </select>
          {message && (
            <p className={`report-incident-msg ${message.includes('failed') ? 'error' : 'success'}`}>
              {message}
            </p>
          )}
          <div className="report-incident-actions">
            <button type="button" className="report-incident-cancel" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="report-incident-submit"
              disabled={!selectedSlug || triggering || loading}
            >
              {triggering ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
