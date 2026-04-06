import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');

if (!existsSync(dist)) {
    mkdirSync(dist, { recursive: true });
}

copyFileSync(join(root, 'styles', 'content.css'), join(dist, 'content.css'));

const common = {
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    logLevel: 'info',
    sourcemap: false,
};

await esbuild.build({
    ...common,
    entryPoints: [join(root, 'src', 'background.ts')],
    outfile: join(dist, 'background.js'),
    format: 'esm',
});

await esbuild.build({
    ...common,
    entryPoints: [join(root, 'src', 'content.ts')],
    outfile: join(dist, 'content.js'),
    format: 'esm',
});

await esbuild.build({
    ...common,
    entryPoints: [join(root, 'src', 'bridge-main.ts')],
    outfile: join(dist, 'bridge.js'),
    format: 'iife',
});

console.log('Built dist/background.js, dist/content.js, dist/bridge.js, dist/content.css');
