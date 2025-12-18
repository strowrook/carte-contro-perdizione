const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🏗️  Build completo per produzione\n');

// Leggi il NODE_ENV dal .env
const envPath = path.join(__dirname, '..', '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) {
    envVars[key.trim()] = value.trim();
  }
});

const NODE_ENV = envVars.NODE_ENV || 'development';

if (NODE_ENV === 'development') {
  console.warn('⚠️  NODE_ENV=development, ma stai buildando per la produzione');
  console.log('📝 Configurazione client per BASE_PATH=/...\n');
  execSync('node scripts/setup-env.js', { stdio: 'inherit' });
} else {
  console.log('1️⃣  Setup configurazione...');
  execSync('node scripts/setup.js', { stdio: 'inherit' });
}

// 2. Build del client
console.log('\n2️⃣  Build del client React...');
try {
  execSync('cd client && npm run build', { stdio: 'inherit' });
  console.log('✅ Client buildato con successo!');
} catch (error) {
  console.error('❌ Errore nel build del client');
  process.exit(1);
}

console.log('\n✨ Build completato!\n');