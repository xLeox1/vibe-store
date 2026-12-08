# vibe-store

The storefront connects directly to Supabase from the browser, so its project
URL is public and appears in `index.html`. Netlify excludes only `SUPABASE_URL`
from environment-variable secret matching. Keep webhook secrets and private
keys out of the storefront; secret scanning remains enabled.
