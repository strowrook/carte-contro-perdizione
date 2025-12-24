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

// Leggi i valori dal .env principale
const BASE_PATH_CONFIG = envVars.BASE_PATH || '';
const PRODUCTION_URL_CONFIG = envVars.PRODUCTION_URL || '';
const PORT_CONFIG = envVars.PORT || '3000';

// Per il client, sempre leggere dal .env della root
// BASE_PATH viene usato sia per dev che per prod
const BASE_PATH_DEV = BASE_PATH_CONFIG;
const BASE_PATH_PROD = BASE_PATH_CONFIG;

// API_URL dipende dall'ambiente
const API_URL_DEV = 'http://localhost:' + PORT_CONFIG; // Sempre localhost per sviluppo
const API_URL_PROD = PRODUCTION_URL_CONFIG || 'https://tuodominio.com'; // URL di produzione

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
console.log(`   BASE_PATH: ${BASE_PATH_PROD}`);
console.log(`   API URL (dev): ${API_URL_DEV}`);
console.log(`   API URL (prod): ${API_URL_PROD}`);

