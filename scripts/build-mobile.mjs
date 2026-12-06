import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const webDir = new URL('../build/mobile/', import.meta.url);
const source = new URL('../design/', import.meta.url);
await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });
await cp(source, webDir, { recursive: true });
await writeFile(new URL('trial-config.js', webDir),
  'window.openWalleyTrial = true;\nwindow.openWalleySyncAvailable = false;\n');
