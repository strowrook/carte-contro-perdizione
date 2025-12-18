const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Setup automatico Carte Contro la Perdizione\n');

// Verifica che esista .env
const envPath = path.join(__dirname, '..', '.env');
if (!fs.existsSync(envPath)) {
  console.error('❌ File .env non trovato! Creane uno prima di continuare.');
  console.log('\nEsempio .env:');
  console.log('BASE_PATH=/');
  console.log('PORT=3000');
  console.log('PRODUCTION_URL=https://tuodominio.com');
  console.log('NODE_ENV=development');
}

// Leggi NODE_ENV dal .env
const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) {
    envVars[key.trim()] = value.trim();
  }
});

const NODE_ENV = envVars.NODE_ENV || 'development';

// Se siamo in development locale, non eseguire il setup
if (NODE_ENV === 'development') {
  console.log('⚙️  Modalità DEVELOPMENT rilevata');
  console.log('📝 Generazione file .env del client (sempre con BASE_PATH=/)...');
  execSync('node scripts/setup-env.js', { stdio: 'inherit' });
  console.log('\n✨ Setup completato (client sempre con BASE_PATH=/)!\n');
  console.log('Prossimi passi:');
  console.log('  - Sviluppo: npm run dev (server) + npm run client');
  console.log('  - Build: npm run build:all');
  process.exit(0);
}

// Se siamo in production, esegui il setup completo
console.log('🏭 Modalità PRODUCTION rilevata');
console.log('📝 Generazione file .env del client con BASE_PATH dal .env...');
execSync('node scripts/setup-env.js', { stdio: 'inherit' });

console.log('\n📦 Aggiornamento package.json del client per la produzione...');
execSync('node scripts/setup-package.js', { stdio: 'inherit' });

console.log('\n✨ Setup completo per PRODUCTION completato!\n');
console.log('Prossimi passi:');
console.log('  - Build: npm run build:all');
console.log('  - Package: npm run package');