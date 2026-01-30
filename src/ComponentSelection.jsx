import { useState, useCallback, useEffect } from 'react'
import './ComponentSelection.css'

const API_BASE = import.meta.env.VITE_API_BASE || '/api'

function CategoryCheckbox({ category, checked, onToggle }) {
  return (
    <label className="component-row component-row-flat">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onToggle(category.slug, e.target.checked)}
      />
      <span className="component-label">{category.name}</span>
      {category.description && (
        <span className="component-desc">{category.description}</span>
      )}
    </label>
  )
}

/** Section row: checkbox beside section name (from SuprSend). When checked, selects section + all subcategories in this section (section.categories from API). */
function SectionCheckbox({ section, checked, onToggle }) {
  return (
    <label className="component-row component-row-flat parent-row">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onToggle(section, e.target.checked)}
      />
      <span className="component-label">{section.name}</span>
    </label>
  )
}

function ComponentSelection({ email, sms, onBack, onSaved }) {
  const distinctId = (email?.trim() || sms?.trim()) || ''
  const [sections, setSections] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoriesError, setCategoriesError] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const [triggerOpen, setTriggerOpen] = useState(false)
  const [triggerComponent, setTriggerComponent] = useState('')
  const [triggering, setTriggering] = useState(false)
  const [triggerMessage, setTriggerMessage] = useState(null)

  // Sections and subcategories come from SuprSend preference API (GET /v1/tenant/{id}/preference/). Section checkbox subscribes to section + all its subcategories (section.slug + section.categories from API); nothing hardcoded.
  useEffect(() => {
    let cancelled = false
    async function load() {
      setCategoriesLoading(true)
      setCategoriesError(null)
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 15000)
        const res = await fetch(`${API_BASE}/categories`, { signal: controller.signal })
        clearTimeout(timeoutId)
        const data = await res.json().catch(() => ({}))
        if (cancelled) return
        if (!res.ok) {
          const msg = data?.message || data?.error || `Failed to load categories (${res.status})`
          setCategoriesError(msg)
          setSections([])
          return
        }
        setSections(data.sections || [])
      } catch (err) {
        if (!cancelled) {
          const msg = err.message || 'Failed to load categories'
          const hint = msg.includes('fetch') || msg.includes('Network') ? ' Is the backend running? Run: npm run dev:server' : ''
          setCategoriesError(msg + hint)
          setSections([])
        }
      } finally {
        if (!cancelled) setCategoriesLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  // After categories load, if email or sms is present, fetch user's current subscriptions from SuprSend so checkboxes persist on refresh.
  useEffect(() => {
    if (!distinctId || sections.length === 0) return
    let cancelled = false
    async function loadPreferences() {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 15000)
        const query = email?.trim() ? `email=${encodeURIComponent(email.trim())}` : `sms=${encodeURIComponent(sms.trim())}`
        const res = await fetch(`${API_BASE}/user-preferences?${query}`, { signal: controller.signal })
        clearTimeout(timeoutId)
        const data = await res.json().catch(() => ({}))
        if (cancelled) return
        const ids = Array.isArray(data?.selectedIds) ? data.selectedIds : []
        setSelectedIds(ids)
      } catch {
        if (!cancelled) setSelectedIds([])
      }
    }
    loadPreferences()
    return () => { cancelled = true }
  }, [distinctId, email, sms, sections.length])

  const toggleId = useCallback((id, checked) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((x) => x !== id)
    )
  }, [])

  /** Toggle section: checked = subscribe to section + all subcategories (section.slug + section.categories[].slug from API); unchecked = remove section and all its subcategories. All data from SuprSend. */
  const toggleSection = useCallback((section, checked) => {
    const sectionId = section.slug
    const childSlugs = (section.categories || []).map((c) => c.slug)
    const sectionAndChildren = [sectionId, ...childSlugs]
    setSelectedIds((prev) => {
      if (checked) {
        const without = prev.filter((id) => id !== sectionId && !childSlugs.includes(id))
        return [...without, ...sectionAndChildren]
      }
      return prev.filter((id) => id !== sectionId && !childSlugs.includes(id))
    })
  }, [])

  const handleSave = async (e) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      // Send only the channel the user subscribed with (no empty email when SMS-only)
      const hasEmail = (email != null && String(email).trim()) !== ''
      const body = hasEmail
        ? { email: email.trim(), selectedIds }
        : { sms: (sms || '').trim(), selectedIds }
      const res = await fetch(`${API_BASE}/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        let msg = data.message || `Subscribe failed: ${res.status}`
        // Never show "Email is required" when user subscribed via SMS
        if (!hasEmail && /email/i.test(msg) && /required/i.test(msg)) {
          msg = 'SMS-only subscription is not allowed by your notification provider. Please subscribe with email, or contact support to enable SMS.'
        }
        throw new Error(msg)
      }
      setSuccess(true)
      onSaved?.()
    } catch (err) {
      setError(err.message || 'Failed to save preferences.')
    } finally {
      setSaving(false)
    }
  }

  const handleTrigger = async () => {
    if (!triggerComponent) return
    setTriggering(true)
    setTriggerMessage(null)
    try {
      const res = await fetch(`${API_BASE}/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objectId: triggerComponent }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || `Trigger failed: ${res.status}`)
      setTriggerMessage('Notification sent. Check your email or SMS for the alert.')
      setTriggerOpen(false)
      setTriggerComponent('')
    } catch (err) {
      setTriggerMessage(err.message || 'Trigger failed.')
    } finally {
      setTriggering(false)
    }
  }

  const allCategories = sections.flatMap((s) => s.categories || [])
  /** Trigger: sections and subcategories from API (so you can trigger by section e.g. eSignature or by category e.g. NA1). */
  const triggerOptions = [
    ...sections.map((s) => ({ slug: s.slug, name: s.name })),
    ...allCategories.map((c) => ({ slug: c.slug, name: c.name })),
  ]

  return (
    <div className="component-selection-page">
      <header className="component-selection-header">
        <a href="#" className="back-link" onClick={(e) => { e.preventDefault(); onBack() }}>
          ← Current Status
        </a>
        <div className="component-selection-header-right">
          <button type="button" className="trigger-button-header" onClick={() => setTriggerOpen(true)}>
            Report incident
          </button>
        </div>
      </header>

      {triggerOpen && (
        <div className="trigger-overlay" onClick={(e) => e.target === e.currentTarget && setTriggerOpen(false)} role="dialog" aria-modal="true">
          <div className="trigger-modal">
            <h3 className="trigger-title">Report incident</h3>
            <p className="trigger-desc">Select a category to send a test notification to its subscribers.</p>
            <select
              className="trigger-select"
              value={triggerComponent}
              onChange={(e) => setTriggerComponent(e.target.value)}
              aria-label="Category or section"
            >
              <option value="">Select category or section…</option>
              {triggerOptions.map((o) => (
                <option key={o.slug} value={o.slug}>{o.name}</option>
              ))}
            </select>
            {triggerMessage && <p className={`trigger-msg ${triggerMessage.includes('failed') ? 'error' : 'success'}`}>{triggerMessage}</p>}
            <div className="trigger-actions">
              <button type="button" className="trigger-cancel" onClick={() => setTriggerOpen(false)}>Cancel</button>
              <button type="button" className="trigger-submit" onClick={handleTrigger} disabled={!triggerComponent || triggering}>
                {triggering ? 'Sending…' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="component-selection-main">
        <h1 className="component-selection-title">Subscribe to updates</h1>
        <p className="component-selection-subtitle">
          Choose which categories you want to receive notifications for. You are subscribing as <strong>{distinctId}</strong>.
        </p>

        {categoriesLoading && <p className="component-selection-loading">Loading categories…</p>}
        {categoriesError && <p className="component-selection-error" role="alert">{categoriesError}</p>}

        {!categoriesLoading && !categoriesError && sections.length === 0 && (
          <p className="component-selection-empty">No preference categories found. This page is fully driven by SuprSend: create sections and subcategories under <strong>Settings → Preference categories</strong> (or Developers → Notification categories), then <strong>Publish Changes</strong>. Set <code>SUPRSEND_TENANT_ID</code> in your .env if needed.</p>
        )}

        {!categoriesLoading && sections.length > 0 && (
          <form onSubmit={handleSave} className="component-selection-form">
            <div className="component-groups">
              {sections.map((section) => (
                <div key={section.slug || section.name} className="component-group">
                  <SectionCheckbox
                    section={section}
                    checked={selectedIds.includes(section.slug)}
                    onToggle={toggleSection}
                  />
                  {(section.categories || []).map((cat) => (
                    <CategoryCheckbox
                      key={cat.slug}
                      category={cat}
                      checked={selectedIds.includes(cat.slug)}
                      onToggle={toggleId}
                    />
                  ))}
                </div>
              ))}
            </div>

            {error && <p className="component-selection-error" role="alert">{error}</p>}
            {success && <p className="component-selection-success">Preferences saved. You will receive notifications for the selected categories.</p>}

            <div className="component-selection-actions">
              <button type="submit" className="save-button" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="component-selection-footer">
        <a href="#contact">Contact Us</a>
        <a href="#terms">Terms of Use</a>
        <a href="#privacy">Privacy</a>
      </footer>
    </div>
  )
}

export default ComponentSelection
