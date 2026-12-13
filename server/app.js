import express from 'express'
import cors from 'cors'
import logger from './middleware/logger.js'
import routes from './routes/index.js'
import { errorHandler, notFound } from './middleware/errorHanderl.js'
const app = express()
app.use(express.json())
app.use(logger)
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'https://personal-productivity-dashboard-ten.vercel.app',
  ...(process.env.FRONTEND_URL || '').split(','),
]
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean)

app.use(
  cors({
    origin(origin, callback) {
      // allow tools with no origin (curl, health checks) and listed sites
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      // allow your own Vercel preview links only
      if (/^https:\/\/personal-productivity-dashboard-[a-z0-9-]+-arachne5\.vercel\.app$/.test(origin)) {
        return callback(null, true)
      }
      return callback(null, false)
    },
  }),
)


app.use('/api', routes)
app.use('/api',notFound)
app.use(errorHandler)
export default app
