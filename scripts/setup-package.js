const fs = require('fs');
const path = require('path');

// Leggi il .env principale
const envPath = path.join(__dirname, '..', '.env');
const envContent = fs.readFileSync(envPath, 'utf8');

// Parsing del .env
const envVars = {};
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) {
    envVars[key.trim()] = value.trim();
  }
});

const BASE_PATH = envVars.BASE_PATH || '';

// Leggi package.json del client
const packagePath = path.join(__dirname, '..', 'client', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));

// Aggiorna homepage
if (BASE_PATH) {
  packageJson.homepage = BASE_PATH;
} else {
  delete packageJson.homepage;
}

// Scrivi il package.json aggiornato
fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2));

console.log('✅ package.json del client aggiornato!');
console.log(`   homepage: ${BASE_PATH || '(root)'}`);