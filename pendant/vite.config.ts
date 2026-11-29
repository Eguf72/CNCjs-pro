import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: für den lokalen Dev-Server "/".
// Für das Mounten in cncjs (--mount /pendant:...) per "yarn build:mount" auf "/pendant/".
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [react()],
  optimizeDeps: {
    // socket.io-client v2 ist kein ESM-Paket -> Vite muss es vor-bündeln.
    include: ['socket.io-client'],
  },
  server: {
    host: true,
    port: 5173,
  },
});
