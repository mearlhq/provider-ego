import { defineConfig } from 'vitest/config';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
const host = resolve('.cache/native-host/package/dist/page-runtime.js');
export default defineConfig({
  resolve: { alias: existsSync(host) ? { '@mearl/native-host/page-runtime': host } : {} },
});
