import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Vercel preview builds can't call the live API (it only accepts the live site), so they use sample data.
if (process.env.VERCEL_ENV === 'preview') process.env.VITE_API_URL = '';

export default defineConfig({
  plugins: [react()],
})
