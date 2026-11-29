import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3001,
    host: 'localhost',
    strictPort: false
  },
  build: {
    outDir: 'dist',
    sourcemap: false,        // disable source maps in production for security
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Split vendor chunks for better caching
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-router-dom')) return 'router';
            if (id.includes('chart.js') || id.includes('react-chartjs-2')) return 'charts';
            if (id.includes('lucide-react') || id.includes('date-fns') || id.includes('axios')) return 'utils';
            return 'vendor';
          }
        }
      }
    }
  },
  preview: {
    port: 3001,
    host: 'localhost'
  }
})
