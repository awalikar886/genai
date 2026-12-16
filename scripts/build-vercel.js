const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const frontendDist = path.join(rootDir, 'frontend', 'dist');
const outDir = path.join(rootDir, 'dist');
const outGenaiDir = path.join(outDir, 'genai');

execSync('npm --prefix frontend run build', { cwd: rootDir, stdio: 'inherit' });

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outGenaiDir, { recursive: true });
fs.cpSync(frontendDist, outGenaiDir, { recursive: true });

console.log('Prepared Vercel output directory at dist/genai');
