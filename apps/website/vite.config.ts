import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
export default defineConfig({ envDir: '../..', server: { watch: { ignored: ['**/dist*/**', '**/.vercel/**', '**/test-results/**'] } }, plugins: [react(), tailwind()], build: { target: 'es2022' }, ssr: { noExternal: true } })
