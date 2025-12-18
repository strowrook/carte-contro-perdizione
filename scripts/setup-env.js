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

const NODE_ENV = envVars.NODE_ENV || 'development';

// In development, ignora COMPLETAMENTE i valori del .env
// Usa sempre i valori hardcoded per lo sviluppo locale
let BASE_PATH_DEV, API_URL_DEV, BASE_PATH_PROD, API_URL_PROD;

if (NODE_ENV === 'development') {
  // Development: valori hardcoded, ignora il .env
  BASE_PATH_DEV = '';
  API_URL_DEV = 'http://localhost:3000';
  BASE_PATH_PROD = '/';
  API_URL_PROD = 'http://localhost:3000';
} else {
  // Production: leggi dal .env
  const BASE_PATH_CONFIG = envVars.BASE_PATH || '';
  const PORT = envVars.PORT || '3000';
  BASE_PATH_DEV = BASE_PATH_CONFIG;
  API_URL_DEV = `http://localhost:${PORT}`;
  BASE_PATH_PROD = BASE_PATH_CONFIG;
  API_URL_PROD = envVars.PRODUCTION_URL || 'https://tuodominio.com';
}

// Genera .env per il client (sviluppo)
const clientEnvDev = `REACT_APP_BASE_PATH=${BASE_PATH_DEV}
REACT_APP_API_URL=${API_URL_DEV}
`;

// Genera .env.production per il client
const clientEnvProd = `REACT_APP_BASE_PATH=${BASE_PATH_PROD}
REACT_APP_API_URL=${API_URL_PROD}
`;

// Scrivi i file
const clientEnvPath = path.join(__dirname, '..', 'client', '.env');
const clientEnvProdPath = path.join(__dirname, '..', 'client', '.env.production');

fs.writeFileSync(clientEnvPath, clientEnvDev);
fs.writeFileSync(clientEnvProdPath, clientEnvProd);

console.log('✅ File .env del client generati con successo!');
console.log(`   Environment: ${NODE_ENV}`);
if (NODE_ENV === 'development') {
  console.log('   ⚠️  MODALITÀ DEVELOPMENT: Tutti i valori del .env vengono ignorati');
  console.log('   ✓ BASE_PATH: / (hardcoded)');
  console.log('   ✓ API URL: http://localhost:3000 (hardcoded)');
} else {
  console.log(`   BASE_PATH: ${BASE_PATH_PROD}`);
  console.log(`   API URL: ${API_URL_PROD}`);
}