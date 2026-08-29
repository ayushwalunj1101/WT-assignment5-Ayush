import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The literal IPv4 loopback, never 'localhost'.
 *
 * On Windows, Node resolves 'localhost' to ::1 before 127.0.0.1. Spring Boot binds
 * IPv4 only by default, so a 'localhost' target fails every request with ECONNREFUSED
 * while the backend is demonstrably running and reachable in the browser.
 */
const BACKEND = 'http://127.0.0.1:8080';

/**
 * No `rewrite`: the Spring controllers already live under /api, so stripping the
 * prefix would turn every proxied call into a 404.
 */
const apiProxy = {
  target: BACKEND,
  changeOrigin: true,
  secure: false,
  configure: (proxy) => {
    proxy.on('error', (err, req, res) => {
      console.error(
        `\n[vite-proxy] Backend unreachable at ${BACKEND}. ` +
          `Is the Spring Boot application running on port 8080?  (${err.code})\n`,
      );

      /*
       * Without this the proxy just drops the socket and the browser sees an
       * empty 500, which the client can only report as "an unexpected error".
       * The one failure anyone actually hits here is "I forgot to start Spring
       * Boot", so it is answered in the same error envelope the application
       * already parses - and the message reaches the screen rather than only
       * this terminal.
       */
      if (res && !res.headersSent && typeof res.writeHead === 'function') {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            status: 503,
            error: 'BACKEND_UNREACHABLE',
            message:
              'Could not reach the result service on port 8080. Start the Spring Boot ' +
              'application (cd backend, then .\\mvnw.cmd spring-boot:run) and try again.',
            path: req && req.url ? req.url : '/api',
            fieldErrors: [],
          }),
        );
      }
    });
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    open: true,
    proxy: {
      '/api': apiProxy,
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    target: 'es2020',
  },
});
