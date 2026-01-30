/**
 * Shared handler for Vercel: export Express app directly.
 * Vercel supports Express natively; each api/*.js re-exports this so all routes use the same app.
 */
import app from './index.js'

export default app
