const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('📦 Creazione eseguibile con pkg\n');

// 0. Leggi il .env per capire la configurazione
const envPath = path.join(__dirname, '..', '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) {
    envVars[key.trim()] = value.trim();
  }
});

const BASE_PATH = envVars.BASE_PATH || '/';
const PORT = envVars.PORT || '3000';
const PRODUCTION_URL = envVars.PRODUCTION_URL || 'https://tuodominio.com';

console.log('📋 Configurazione di deploy:');
console.log(`   BASE_PATH: ${BASE_PATH}`);
console.log(`   PORT: ${PORT}`);
console.log(`   PRODUCTION_URL: ${PRODUCTION_URL}\n`);

// 1. Build con setup
console.log('1️⃣  Build con configurazione di produzione...');
execSync('node scripts/build.js', { stdio: 'inherit' });

// 2. Verifica che pkg sia installato
console.log('\n2️⃣  Verifica pkg...');
try {
  execSync('pkg --version', { stdio: 'pipe' });
} catch (error) {
  console.log('pkg non trovato, installazione in corso...');
  execSync('npm install -g pkg', { stdio: 'inherit' });
}

// 3. Crea cartella dist (pulita)
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  console.log('\n3️⃣  Pulizia cartella dist precedente...');
  execSync(`rm -rf ${distDir}`, { stdio: 'inherit' });
}
fs.mkdirSync(distDir, { recursive: true });

// 4. Crea l'eseguibile
console.log('\n4️⃣  Creazione eseguibile...');
try {
  //execSync('pkg server/server.js --targets latest-linux-x64 --output dist/carte-perdizione', { stdio: 'inherit' });
  execSync('pkg .', { stdio: 'inherit' });
  console.log('✅ Eseguibile creato in dist/carte-perdizione');
} catch (error) {
  console.error('❌ Errore nella creazione dell\'eseguibile');
  process.exit(1);
}

// 5. Copia client/build nella cartella dist
console.log('\n5️⃣  Copia file statici del client...');
const buildSrc = path.join(__dirname, '..', 'client', 'build');
const buildDest = path.join(distDir, 'client', 'build');

// Crea cartelle
if (!fs.existsSync(path.join(distDir, 'client'))) {
  fs.mkdirSync(path.join(distDir, 'client'), { recursive: true });
}

// Copia ricorsivamente
if (fs.existsSync(buildSrc)) {
  const copyRecursive = (src, dest) => {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    
    const entries = fs.readdirSync(src, { withFileTypes: true });
    
    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      
      if (entry.isDirectory()) {
        copyRecursive(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  };
  
  copyRecursive(buildSrc, buildDest);
  console.log('✅ Client build copiato');
} else {
  console.error('❌ Client build non trovato! Esegui prima npm run build');
  process.exit(1);
}

// Copia server/cards.json di default
const cardsJsonPath = path.join(__dirname, '..', 'server', 'cards.json');
if (fs.existsSync(cardsJsonPath)) {
  fs.copyFileSync(cardsJsonPath, path.join(distDir, 'cards.json'));
  console.log('✅ Database delle carte cards.json copiato');
} else {
  console.error('❌ Errore: Database delle carte cards.json non trovato!');
  process.exit(1);
}

// 7. Crea .env con la configurazione corretta
console.log('✅ File .env creato con configurazione di produzione');
const envConfigContent = `# Configurazione Carte Contro la Perdizione
BASE_PATH=${BASE_PATH}
PORT=${PORT}
PRODUCTION_URL=${PRODUCTION_URL}
NODE_ENV=production
`;
fs.writeFileSync(path.join(distDir, '.env'), envConfigContent);

// 7. Crea script di avvio
const startScript = `#!/bin/bash

# Carte Contro la Perdizione
# Avvio automatico

DIR="$( cd "$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

# Carica variabili d'ambiente
if [ -f .env ]; then
  export $(cat .env | xargs)
fi

# Avvia l'applicazione
./carte-perdizione
`;

fs.writeFileSync(path.join(distDir, 'start.sh'), startScript);
fs.chmodSync(path.join(distDir, 'start.sh'), '755');
console.log('✅ start.sh creato');

// 9. Crea README con istruzioni
const readmeContent = `# Carte Contro la Perdizione - Deploy

## 📦 Struttura del package

\`\`\`
dist/
├── carte-perdizione      # Eseguibile Node.js compilato
├── client/
│   └── build/           # File statici React (ospitati dal server)
├── .env                 # Configurazione (BASE_PATH, PORT, PRODUCTION_URL)
├── cards.json           # Database delle carte
├── start.sh             # Script di avvio
└── README.md
\`\`\`

## 🚀 Installazione sul server

### 1. Copia i file sul server
\`\`\`bash
scp -r dist/* user@server:/opt/carte-perdizione/
\`\`\`

### 2. Configura il server (modifica .env)
\`\`\`bash
cd /opt/carte-perdizione
nano .env

# Imposta:
# BASE_PATH=/ccp (il percorso dove è ospitata l'app)
# PORT=3000
# PRODUCTION_URL=https://tuo-dominio.com
# NODE_ENV=production
\`\`\`

### 3. Rendi eseguibili gli script
\`\`\`bash
chmod +x carte-perdizione start.sh
\`\`\`

### 4. Avvia l'applicazione
\`\`\`bash
./start.sh
\`\`\`

## ℹ️ Informazioni importanti

- L'app si connette automaticamente a \`PRODUCTION_URL\` quando NODE_ENV=production
- I file statici del client vengono serviti dal server Node.js
- Il BASE_PATH deve corrispondere al percorso dove è ospitata l'app
- Assicurati che PORT sia accessibile dal reverse proxy
`;

fs.writeFileSync(path.join(distDir, 'README.md'), readmeContent);
console.log('✅ README.md creato\n');

// 10. Resoconto finale
console.log('═══════════════════════════════════════════════════════════');
console.log('✨ Package completato con successo!\n');
console.log('📁 Percorso deploy: dist/\n');
console.log('📋 File inclusi:');
console.log('   ✅ carte-perdizione (eseguibile)');
console.log('   ✅ client/build/ (file statici)');
console.log('   ✅ cards.json (database)');
console.log('   ✅ .env (configurazione)');
console.log('   ✅ start.sh (script avvio)');
console.log('   ✅ README.md (istruzioni)');
console.log('\n🚀 Prossimi passi:');
console.log('   1. Copia dist/ sul server');
console.log('   2. Configura .env sul server');
console.log('   3. Esegui: ./start.sh');
console.log('═══════════════════════════════════════════════════════════\n');
