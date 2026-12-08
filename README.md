# -Personal-Productivity-Dashboard

## Deployment

The frontend and Express API are separate applications. Deploy the `server` directory
to a Node.js host with `npm start`, and configure `DATABASE_URL`, `JWT_SECRET`,
`SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` there. In the Vercel project, set
`VITE_API_URL` to the backend's origin (for example,
`https://your-api.example.com`, without a trailing slash or `/api`), then redeploy
the frontend.

When `VITE_API_URL` is unset, the frontend uses same-origin `/api` requests, which
works with the local Vite proxy during development.
