import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const manifest = JSON.parse(readFileSync(resolve(dist, '.vite/manifest.json'), 'utf8'));
const routes = {
  '/': 'src/views/OperationsView.vue',
  '/admin': Object.keys(manifest).find(key => manifest[key].name === 'AdminDashboard'),
  '/audit': 'src/components/AuditDashboard.vue',
  '/privacy': 'src/components/PrivacyDashboard.vue',
  '/root': 'src/components/SuperAdminDashboard.vue',
  '/change-password': 'src/components/PasswordChangePage.vue',
  '/login': 'src/components/Login.vue',
  '/forgot-password': 'src/components/ForgotPassword.vue',
  '/reset-password': 'src/components/ResetPassword.vue',
  '/auth/renew': 'src/components/SessionRenewal.vue',
};

function collect(key, seen) {
  if (!key || seen.has(key)) return;
  const entry = manifest[key];
  if (!entry) throw new Error('Missing manifest entry: ' + key);
  seen.add(key);
  for (const dependency of entry.imports || []) collect(dependency, seen);
}

for (const [route, key] of Object.entries(routes)) {
  if (!key || !manifest[key]) throw new Error('Missing route entry: ' + route);
  const entries = new Set();
  collect('index.html', entries);
  collect(key, entries);
  const files = new Set([...entries].map(entry => manifest[entry].file).filter(file => file.endsWith('.js')));
  const buffers = [...files].map(file => readFileSync(resolve(dist, file)));
  const raw = buffers.reduce((sum, buffer) => sum + buffer.length, 0);
  const gzip = buffers.reduce((sum, buffer) => sum + gzipSync(buffer).length, 0);
  process.stdout.write(`${route} | ${(raw / 1024).toFixed(1)} | ${(gzip / 1024).toFixed(1)}\n`);
}
