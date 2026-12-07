import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const clientDir = path.join(rootDir, 'client');
const serverDir = path.join(rootDir, 'server');
const deployDir = path.join(rootDir, 'deploy');
const zipPath = path.join(rootDir, 'safetydocs-deploy.zip');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('1/4 Building React frontend (client/dist)...');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execSync(`${npmCmd} --prefix "${clientDir}" run build`, { stdio: 'inherit' });

console.log('2/4 Assembling single-folder production bundle in deploy/ ...');
if (fs.existsSync(deployDir)) {
  fs.rmSync(deployDir, { recursive: true, force: true });
}
fs.mkdirSync(deployDir, { recursive: true });

// Copy backend source (src/) and compiled frontend (public/)
copyDir(path.join(serverDir, 'src'), path.join(deployDir, 'src'));
copyDir(path.join(clientDir, 'dist'), path.join(deployDir, 'public'));
fs.mkdirSync(path.join(deployDir, 'uploads', 'documents'), { recursive: true });
fs.mkdirSync(path.join(deployDir, 'uploads', 'signed'), { recursive: true });
fs.mkdirSync(path.join(deployDir, 'uploads', 'training'), { recursive: true });

// Root app.js (default startup file for SPanel / CloudLinux / cPanel NodeJS Manager)
fs.writeFileSync(
  path.join(deployDir, 'app.js'),
  `// Single-folder production entry point for SPanel / cPanel / CloudLinux / VPS\nimport './src/server.js';\n`,
  'utf8'
);

// Clean production package.json
const serverPkg = JSON.parse(fs.readFileSync(path.join(serverDir, 'package.json'), 'utf8'));
const deployPkg = {
  name: 'safetydocs-enterprise',
  version: serverPkg.version || '1.0.0',
  private: true,
  type: 'module',
  main: 'app.js',
  scripts: {
    start: 'node app.js'
  },
  dependencies: serverPkg.dependencies || {}
};
fs.writeFileSync(path.join(deployDir, 'package.json'), JSON.stringify(deployPkg, null, 2) + '\n', 'utf8');

// Ready-to-edit .env.example
fs.writeFileSync(
  path.join(deployDir, '.env.example'),
  `# Rename this file to .env and enter your production MySQL & SMTP details
PORT=5000

# MySQL Database (use localhost if MySQL is on the same SPanel/cPanel server)
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=your_mysql_database

# Security (generate a long random string)
JWT_SECRET=change_this_to_a_long_random_64_char_secret

# Optional: Enterprise Email Alerting (Critical Incidents, Compliance Reports, Expiring Certs)
SMTP_HOST=
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
`,
  'utf8'
);

// 3-step INSTALL.md
fs.writeFileSync(
  path.join(deployDir, 'INSTALL.md'),
  `# SafetyDocs Enterprise — 3-Step Shared Hosting Install Guide

## SPanel / CloudLinux / cPanel (NodeJS Manager — No Terminal Needed)

1. **Upload & Extract**
   - In **File Manager**, create a clean folder in your home directory (for example: \`safetydocs-app\`).
   - Upload \`safetydocs-deploy.zip\` into \`safetydocs-app\` and click **Extract**.

2. **Configure Database (.env)**
   - Rename \`.env.example\` to \`.env\`.
   - Edit \`.env\` and fill in \`DB_HOST\` (usually \`localhost\`), \`DB_USER\`, \`DB_PASSWORD\`, \`DB_NAME\`, and a strong \`JWT_SECRET\`.

3. **Attach Domain in NodeJS Manager**
   - Open **NodeJS Manager -> Create Application**:
     - **Node.js Version**: \`20.x\` or \`22.x\`
     - **Application Mode**: \`Production\`
     - **Application Root**: \`safetydocs-app\` *(relative path — do NOT start with /home/...)*
     - **Application URL**: Select your domain/subdomain and leave the path box blank
     - **Application Startup File**: \`app.js\`
   - Click **Create**, then click **Run NPM Install**, then click **Restart**.

## Verify
- Open \`https://your-domain/api/health\` -> should return \`{"status":"ok","service":"SafetyDocs API","frontendLoaded":true}\`.
- Open \`https://your-domain/\` -> loads the SafetyDocs Enterprise login screen.
`,
  'utf8'
);

console.log('3/4 Creating safetydocs-deploy.zip ...');
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}
if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${deployDir}', '${zipPath}')"`,
    { stdio: 'inherit' }
  );
} else {
  execSync(`cd "${deployDir}" && zip -rq "${zipPath}" .`, { stdio: 'inherit' });
}

const sizeMb = (fs.statSync(zipPath).size / (1024 * 1024)).toFixed(2);
console.log(`4/4 Done! Ready-to-upload package created: safetydocs-deploy.zip (${sizeMb} MB)`);
