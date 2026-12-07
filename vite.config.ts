import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fleetApiPlugin } from './server/api';

export default defineConfig({
  plugins: [react(), tailwindcss(), fleetApiPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // Public tunnel hosts (e.g. *.free.pinggy.net) must be allowed by Vite.
    allowedHosts: true,
  },
});
