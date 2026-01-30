/**
 * Backend for status page: SuprSend categories/preferences, user upsert, object subscriptions, and trigger.
 * Set SUPRSEND_WORKSPACE, SUPRSEND_API_KEY; optional: SUPRSEND_TENANT_ID (defaults to SUPRSEND_WORKSPACE), SUPRSEND_WORKFLOW_SLUG
 */
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '..', '.env') })

import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json())

const SUPRSEND_BASE = 'https://hub.suprsend.com'

/** GET /api - identify this server (so you can confirm proxy hits the status-page backend) */
app.get('/api', (_req, res) => {
  res.json({ name: 'status-page API', routes: ['/api/health', '/api/tenants', '/api/categories', '/api/categories/debug', 'GET /api/user-preferences', 'POST /api/subscribe', 'POST /api/trigger'] })
})

/** Each category has its own object type (and object id = slug). No shared status_components type. */
let resolvedTenantId = null
function getTenantId() {
  return resolvedTenantId ?? process.env.SUPRSEND_TENANT_ID ?? process.env.SUPRSEND_WORKSPACE
}

async function suprSend(method, path, body = undefined) {
  const workspace = process.env.SUPRSEND_WORKSPACE
  const apiKey = process.env.SUPRSEND_API_KEY
  if (!workspace || !apiKey) {
    throw new Error('SUPRSEND_WORKSPACE and SUPRSEND_API_KEY must be set')
  }
  const url = `${SUPRSEND_BASE}${path}`
  const opts = {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
  }
  if (body !== undefined) opts.body = JSON.stringify(body)
  const res = await fetch(url, opts)
  if (res.status === 204) return null
  const text = await res.text()
  let data
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    throw new Error(`SuprSend error: ${res.status} ${text}`)
  }
  if (!res.ok) {
    const errMsg = data?.message ?? data?.error ?? (typeof data?.detail === 'string' ? data.detail : null) ?? `SuprSend ${res.status}: ${text}`
    throw new Error(errMsg)
  }
  return data
}

/** Derive a stable slug from section name when SuprSend doesn't provide one (e.g. "eSignature" → "esignature"). */
function slugFromName(name) {
  if (!name || typeof name !== 'string') return 'section'
  return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}

/** Try to load categories for a given tenantId; returns { sections, allCategories } or throws. */
async function fetchCategoriesForTenant(tenantId) {
  // Try full preference API first (sections + subcategories)
  const data = await suprSend('GET', `/v1/tenant/${encodeURIComponent(tenantId)}/preference/`)
  const rootCategories = data?.root_categories || []
  const sections = []
  const allCategories = []
  for (const root of rootCategories) {
    const rootSections = root.sections || []
    for (const sec of rootSections) {
      const cats = (sec.categories || []).filter((c) => c.visible_to_subscriber !== false)
      if (cats.length === 0) continue
      const secName = sec.name || sec.slug || 'Section'
      const secSlug = sec.slug || slugFromName(secName)
      sections.push({
        name: secName,
        slug: secSlug,
        categories: cats.map((c) => {
          const slug = c.category
          const name = c.name || c.category
          const description = c.description || null
          allCategories.push({ slug, name })
          return { slug, name, description }
        }),
      })
    }
  }
  if (sections.length > 0) return { sections, allCategories }
  // Fallback: flat category list API (no sections)
  const limit = 100
  const data2 = await suprSend('GET', `/v1/tenant/${encodeURIComponent(tenantId)}/preference/category/?limit=${limit}&offset=0`)
  const results = data2?.results || []
  const cats = results
    .filter((c) => c.visible_to_subscriber !== false)
    .map((c) => ({
      slug: c.category,
      name: c.name || c.category,
      description: c.description || null,
    }))
  if (cats.length === 0) throw new Error('No categories found for tenant. Create sub-categories in SuprSend (Settings → Preference categories).')
  const all = cats.map((c) => ({ slug: c.slug, name: c.name }))
  return { sections: [{ name: 'Categories', slug: 'categories', categories: cats }], allCategories: all }
}

/**
 * Fetch tenant full preference from SuprSend (sections + subcategories). No hardcoding.
 * If configured tenant (e.g. "docusign") is not found, tries first tenant from GET /v1/tenant/.
 */
async function getCategoriesWithSections() {
  const tenantId = getTenantId()
  if (!tenantId) return { sections: [], allCategories: [], error: 'SUPRSEND_TENANT_ID or SUPRSEND_WORKSPACE not set' }

  const tryTenant = async (tid) => {
    try {
      return await fetchCategoriesForTenant(tid)
    } catch (err) {
      return { error: err.message }
    }
  }

  let result = await tryTenant(tenantId)
  if (result.error && (result.error.includes('not found') || result.error.includes('404'))) {
    // Configured tenant doesn't exist; try first tenant from workspace
    try {
      const list = await suprSend('GET', '/v1/tenant/?limit=10')
      const tenants = list?.results || []
      const firstId = tenants[0]?.tenant_id
      if (firstId) {
        console.error(`Tenant "${tenantId}" not found. Using first workspace tenant: ${firstId}`)
        result = await tryTenant(firstId)
        if (!result.error) resolvedTenantId = firstId
      }
    } catch (listErr) {
      console.error('Tenant list error:', listErr.message)
    }
  }
  if (result.error) return { sections: [], allCategories: [], error: result.error }
  return { sections: result.sections, allCategories: result.allCategories, error: null }
}

/** GET /api/health - quick check that backend and env are OK */
app.get('/api/health', (_req, res) => {
  const tenantId = getTenantId()
  const hasEnv = !!(process.env.SUPRSEND_WORKSPACE && process.env.SUPRSEND_API_KEY)
  res.json({ ok: true, tenantId: tenantId || null, hasEnv })
})

/** GET /api/tenants - list tenants in your workspace (use tenant_id as SUPRSEND_TENANT_ID in .env if "tenant not found") */
app.get('/api/tenants', async (_req, res) => {
  try {
    const list = await suprSend('GET', '/v1/tenant/?limit=50')
    const tenants = (list?.results || []).map((t) => ({ tenant_id: t.tenant_id, tenant_name: t.tenant_name }))
    res.json({ tenants })
  } catch (err) {
    console.error('Tenants error:', err)
    res.status(500).json({ message: err.message || 'Failed to list tenants' })
  }
})

/** GET /api/categories/debug - returns last SuprSend error (no secrets) to diagnose "Failed to load categories" */
app.get('/api/categories/debug', async (_req, res) => {
  const tenantId = getTenantId()
  const workspace = process.env.SUPRSEND_WORKSPACE
  const out = { tenantId, workspace: workspace ? 'set' : 'missing', steps: [] }
  if (!tenantId || !workspace) {
    out.error = 'SUPRSEND_TENANT_ID/SUPRSEND_WORKSPACE not set'
    return res.json(out)
  }
  try {
    const url = `${SUPRSEND_BASE}/v1/tenant/${encodeURIComponent(tenantId)}/preference/`
    out.steps.push({ name: 'preference', url: url.replace(SUPRSEND_BASE, '') })
    const fetchRes = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${process.env.SUPRSEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
    })
    const text = await fetchRes.text()
    out.steps[0].status = fetchRes.status
    if (!fetchRes.ok) {
      try {
        out.steps[0].body = JSON.parse(text)
      } catch {
        out.steps[0].body = text.slice(0, 200)
      }
      out.error = `preference/ returned ${fetchRes.status}`
      return res.json(out)
    }
    const data = JSON.parse(text)
    const rootCategories = data?.root_categories || []
    out.sectionsCount = rootCategories.reduce((n, r) => n + (r.sections?.length || 0), 0)
    out.categoriesCount = rootCategories.reduce((n, r) => n + (r.sections || []).reduce((m, s) => m + (s.categories?.length || 0), 0), 0)
    return res.json(out)
  } catch (err) {
    out.error = err.message
    return res.json(out)
  }
})

/** GET /api/categories - sections and subcategories from SuprSend (for subscribe UI and trigger). Also ensures objects exist for each section and category slug. */
app.get('/api/categories', async (_req, res) => {
  try {
    if (!process.env.SUPRSEND_WORKSPACE || !process.env.SUPRSEND_API_KEY) {
      return res.status(503).json({
        message: 'SUPRSEND_WORKSPACE and SUPRSEND_API_KEY must be set in Vercel Environment Variables. Add them in Project → Settings → Environment Variables, then redeploy.',
        sections: [],
      })
    }
    const { sections, allCategories, error } = await getCategoriesWithSections()
    // No categories: return 200 with empty sections so UI loads; include message for empty state
    if (error) {
      const noCategories = error.includes('No categories found') || error.includes('No categories')
      return res.status(noCategories ? 200 : 400).json({ message: error, sections: [] })
    }
    // Ensure each section and category has an object so trigger can send to subscribers
    for (const sec of sections) {
      const s = encodeURIComponent(sec.slug)
      await suprSend('POST', `/v1/object/${s}/${s}/`, {}).catch(() => null)
    }
    for (const cat of allCategories) {
      const ot = encodeURIComponent(cat.slug)
      const oid = encodeURIComponent(cat.slug)
      await suprSend('POST', `/v1/object/${ot}/${oid}/`, {}).catch(() => null)
    }
    res.json({ sections })
  } catch (err) {
    console.error('Categories error:', err)
    res.status(500).json({ message: err.message || 'Failed to load categories' })
  }
})

/** GET /api/user-preferences?email=xxx or ?sms=xxx - returns { selectedIds } from SuprSend object subscriptions so the subscribe UI can restore checkboxes on refresh. */
app.get('/api/user-preferences', async (req, res) => {
  try {
    const email = (req.query.email && typeof req.query.email === 'string') ? req.query.email.trim() : ''
    const sms = (req.query.sms && typeof req.query.sms === 'string') ? req.query.sms.trim() : ''
    const distinctId = email || sms
    if (!distinctId) {
      return res.status(400).json({ message: 'email or sms query is required' })
    }
    if (!process.env.SUPRSEND_WORKSPACE || !process.env.SUPRSEND_API_KEY) {
      return res.status(503).json({ message: 'SUPRSEND_WORKSPACE and SUPRSEND_API_KEY must be set', selectedIds: [] })
    }
    const normalizedId = email ? distinctId.toLowerCase() : distinctId
    const { sections, allCategories } = await getCategoriesWithSections()
    const validSlugs = new Set([...sections.map((s) => s.slug), ...allCategories.map((c) => c.slug)])

    const selectedIds = []
    let after = null
    const limit = 100
    do {
      const path = `/v1/user/${encodeURIComponent(normalizedId)}/subscribed_to/object/?limit=${limit}${after ? `&after=${encodeURIComponent(after)}` : ''}`
      const data = await suprSend('GET', path).catch((err) => {
        if (err.message && (err.message.includes('404') || err.message.includes('not found'))) return { results: [], meta: { has_next: false } }
        throw err
      })
      const results = data?.results || []
      for (const r of results) {
        const id = r?.object?.id ?? r?.object?.object_type
        if (id && validSlugs.has(id)) selectedIds.push(id)
      }
      const hasNext = data?.meta?.has_next === true
      after = hasNext ? data?.meta?.after : null
    } while (after)

    return res.json({ selectedIds })
  } catch (err) {
    console.error('User preferences error:', err)
    return res.status(500).json({ message: err.message || 'Failed to load preferences', selectedIds: [] })
  }
})

/** POST /api/subscribe - body: { email?, sms?, selectedIds: string[] }. Provide either email or sms (E.164 for SMS, e.g. +1234567890).
 * selectedIds can include section slugs and category slugs. Keeps SuprSend in sync: preference opt_in/opt_out + object subscriptions. */
app.post('/api/subscribe', async (req, res) => {
  let isSmsOnlyRequest = false
  try {
    const { email, sms, selectedIds } = req.body
    // Treat missing or empty string as absent; prefer sms when both present so SMS-only flow works
    const emailVal = (email != null && typeof email === 'string') ? String(email).trim() : ''
    const smsVal = (sms != null && typeof sms === 'string') ? String(sms).trim() : ''
    isSmsOnlyRequest = !!smsVal && !emailVal
    if (emailVal && smsVal) {
      return res.status(400).json({ message: 'Provide either email or sms, not both' })
    }
    if (!emailVal && !smsVal) {
      return res.status(400).json({ message: 'Email or SMS (phone in E.164) is required' })
    }
    const distinctId = smsVal ? smsVal : emailVal.toLowerCase()
    const { sections, allCategories } = await getCategoriesWithSections()
    const sectionSlugs = new Set(sections.map((s) => s.slug))
    const categorySlugs = new Set(allCategories.map((c) => c.slug))
    const validSlugs = new Set([...sectionSlugs, ...categorySlugs])
    const ids = Array.isArray(selectedIds)
      ? selectedIds.filter((id) => validSlugs.has(id))
      : []

    const tenantId = getTenantId()

    // Upsert user: add email or SMS channel (SuprSend requires E.164 for $sms, e.g. +1234567890)
    // Some SuprSend workspaces require $email; for SMS-only we try with $sms first, then retry with a placeholder email if "email is required"
    let payload = emailVal ? { $email: [distinctId] } : { $sms: [distinctId] }
    try {
      await suprSend('POST', `/v1/user/${encodeURIComponent(distinctId)}/`, payload)
    } catch (userErr) {
      const errMsg = (userErr.message || '').toString()
      if (!emailVal && /email/i.test(errMsg) && /required/i.test(errMsg)) {
        // Workaround: add a non-routable placeholder email so user can be created and receive SMS
        const placeholderEmail = `sms-${distinctId.replace(/\D/g, '')}@sms.placeholder.local`
        payload = { $sms: [distinctId], $email: [placeholderEmail] }
        await suprSend('POST', `/v1/user/${encodeURIComponent(distinctId)}/`, payload)
      } else {
        throw userErr
      }
    }

    // Preference category: opt_in for selected categories, opt_out for others (so e.g. uncheck na21 → na21 opt_out on platform)
    for (const cat of allCategories) {
      const preference = ids.includes(cat.slug) ? 'opt_in' : 'opt_out'
      await suprSend('PATCH', `/v1/user/${encodeURIComponent(distinctId)}/preference/category/${encodeURIComponent(cat.slug)}/?tenant_id=${encodeURIComponent(tenantId)}`, {
        preference,
      }).catch(() => null)
    }

    // Object subscription: remove from all section/category objects, then add only to selected (so uncheck na1 + check na11/na21 → na1 subscription removed, only na11/na21)
    for (const slug of validSlugs) {
      const ot = encodeURIComponent(slug)
      const oid = encodeURIComponent(slug)
      await suprSend('DELETE', `/v1/object/${ot}/${oid}/subscription/?recipients=${encodeURIComponent(distinctId)}`, { recipients: [distinctId] }).catch(() => null)
    }
    for (const slug of ids) {
      const ot = encodeURIComponent(slug)
      const oid = encodeURIComponent(slug)
      await suprSend('POST', `/v1/object/${ot}/${oid}/subscription/`, {
        recipients: [distinctId],
      })
    }

    return res.json({ success: true })
  } catch (err) {
    console.error('Subscribe error:', err)
    let msg = (err.message || 'Subscribe failed').toString()
    // For SMS-only requests, never show "Email is required" (or similar) from SuprSend
    if (isSmsOnlyRequest) {
      if (/email/i.test(msg) && /required/i.test(msg)) {
        return res.status(400).json({
          message: 'SMS-only subscription is not allowed by your notification provider. Please subscribe with email, or contact support to enable SMS.',
        })
      }
      // Sanitize any remaining "email is required" phrasing so it never reaches the client
      msg = msg.replace(/\bemail\s+is\s+required\b/gi, 'SMS-only subscription is not supported.')
      msg = msg.replace(/\bemail\s+required\b/gi, 'SMS-only subscription is not supported.')
    }
    return res.status(500).json({ message: msg })
  }
})

/** POST /api/trigger - body: { objectId (section or category slug) }. Sends notification only to object subscribers (no explicit user recipient, so no duplicate). */
app.post('/api/trigger', async (req, res) => {
  try {
    const { objectId } = req.body
    const { sections, allCategories } = await getCategoriesWithSections()
    const validSlugs = new Set([...sections.map((s) => s.slug), ...allCategories.map((c) => c.slug)])
    if (!objectId || !validSlugs.has(objectId)) {
      return res.status(400).json({ message: 'Valid objectId (section or category slug) is required' })
    }
    const workflow = process.env.SUPRSEND_WORKFLOW_SLUG || 'status_incident'
    const sectionMatch = sections.find((s) => s.slug === objectId)
    const categoryMatch = allCategories.find((c) => c.slug === objectId)
    const componentName = sectionMatch?.name ?? categoryMatch?.name ?? objectId
    // Only object recipient: subscribers of this object get the notification (no explicit user, so no duplicate)
    const recipients = [{ object_type: objectId, id: objectId }]
    await suprSend('POST', '/trigger/', {
      workflow,
      recipients,
      data: { component_name: componentName },
    })
    return res.json({ success: true })
  } catch (err) {
    console.error('Trigger error:', err)
    const msg = err.message || 'Trigger failed'
    const is404 = msg.includes('workflow not found') || msg.includes('not_found')
    return res.status(is404 ? 404 : 500).json({
      message: is404
        ? 'Workflow not found. Create a workflow in SuprSend with slug "status_incident" (or set SUPRSEND_WORKFLOW_SLUG).'
        : msg,
    })
  }
})

const PORT = process.env.PORT || 3001
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Status page API running on http://localhost:${PORT}`)
  })
}

export default app
