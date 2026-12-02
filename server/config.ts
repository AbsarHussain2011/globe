import fs from 'node:fs';
import path from 'node:path';

// Tiny .env loader (local dev). On Railway, real env vars are already set.
try {
  for (const line of fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {
  /* no .env - fine */
}

const contact = process.env.CONTACT_EMAIL?.trim();

export const config = {
  port: Number(process.env.PORT) || 3000,
  host: '0.0.0.0', // required on Railway
  nasaKey: process.env.NASA_API_KEY || 'DEMO_KEY',
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  userAgent: `GlobeOver/0.2 (hackathon project${contact ? '; ' + contact : ''})`,
  publicDir: path.join(process.cwd(), 'dist', 'public'),
};
