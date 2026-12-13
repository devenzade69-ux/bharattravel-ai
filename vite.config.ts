import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { pathToFileURL } from 'url';

function localApiPlugin(envVars: Record<string, string>): Plugin {
  return {
    name: 'local-api-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          return next();
        }

        // Inject server-side env vars for local development
        process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || envVars.GROQ_API_KEY || envVars.VITE_GROQ_API_KEY || '';
        process.env.OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY || envVars.OPENWEATHER_API_KEY || envVars.VITE_OPENWEATHER_API_KEY || '';

        const parsedUrl = new URL(req.url, 'http://localhost');
        const query: Record<string, string> = {};
        parsedUrl.searchParams.forEach((value, key) => {
          query[key] = value;
        });

        const createMockRes = () => ({
          statusCode: 200,
          status(code: number) {
            this.statusCode = code;
            res.statusCode = code;
            return this;
          },
          setHeader(name: string, value: string) {
            res.setHeader(name, value);
            return this;
          },
          json(data: any) {
            res.statusCode = this.statusCode || 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
            return this;
          },
          end() {
            res.end();
            return this;
          }
        });

        const routeHandler = async (fileRelativePath: string, parsedBody?: any) => {
          const absPath = path.resolve(__dirname, fileRelativePath);
          const moduleUrl = `${pathToFileURL(absPath).href}?t=${Date.now()}`;
          const { default: handler } = await import(moduleUrl);
          const mockReq = {
            method: req.method,
            body: parsedBody,
            query,
            headers: req.headers
          };
          await handler(mockReq, createMockRes());
        };

        if (parsedUrl.pathname === '/api/generate-trip') {
          if (req.method === 'OPTIONS') {
            await routeHandler('./api/generate-trip.js', {});
            return;
          }
          let bodyStr = '';
          req.on('data', (chunk) => {
            bodyStr += chunk;
          });
          req.on('end', async () => {
            try {
              const parsed = bodyStr ? JSON.parse(bodyStr) : {};
              await routeHandler('./api/generate-trip.js', parsed);
            } catch (err: any) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err?.message || 'Invalid request' }));
            }
          });
          return;
        }

        if (parsedUrl.pathname === '/api/weather') {
          try {
            await routeHandler('./api/weather.js');
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err?.message || 'Weather API error' }));
          }
          return;
        }

        next();
      });
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), localApiPlugin(env)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            leaflet: ['leaflet'],
          }
        }
      }
    }
  };
});
