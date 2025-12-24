# 🚀 Guida Deploy e Test - Carte Contro La Perdizione

## ✅ Correzioni Applicate

Ho risolto i problemi di configurazione identificati:

1. **Client ora usa PRODUCTION_URL in produzione**
2. **Corretto path socket: `/ccp/ws` invece di `/ccpws`**
3. **Script setup-env.js genera variabili corrette**
4. **Fallback URL corretto usando `window.location.origin`**

## 📋 Step per Deploy sul Server

### 1. Configurazione Environment

Assicurati che il file `.env` sul server contenga:

```bash
BASE_PATH=/ccp
PORT=3000
PRODUCTION_URL=https://tnas.corgi-komodo.ts.net
NODE_ENV=production
```



### 2. Build del Client

**⚠️ IMPORTANTE: Cambia prima NODE_ENV in production**

```bash
# 1. Modifica .env per production:
# NODE_ENV=production (cambia da development)

# 2. Setup delle variabili d'ambiente e configurazione homepage
npm run setup

# 3. Build del client React
npm run build:client

# 4. Verifica che i file .env del client siano corretti:
cat client/.env.production

# 5. Verifica che homepage sia corretta:
cat client/package.json | grep homepage
```

**Il problema**: Se `NODE_ENV=development`, lo script `npm run setup` NON aggiorna `client/package.json` perché è progettato per usare sempre `homepage: /` in development.

**Con NODE_ENV=production**, vedrai:
```
🏭 Modalità PRODUCTION rilevata
✅ package.json del client aggiornato!
   homepage: /ccp
```

Il file `client/.env.production` dovrebbe contenere:
```
REACT_APP_BASE_PATH=/ccp
REACT_APP_API_URL=https://tnas.corgi-komodo.ts.net
```

Il `client/package.json` dovrebbe contenere:
```json
{
  "homepage": "/ccp"
}
```

⚠️ **CRUCIALE**: `npm run setup` aggiorna automaticamente:
- `client/.env.production` con le variabili corrette
- `client/package.json` con `homepage: "/ccp"`

Questo assicura che i file statici (JS, CSS) vengano caricati da `/ccp/static/js/...` invece che da `/static/js/...`

### 3. Deploy sul Server

```bash
# Copia i file sul server (usando scp, rsync, etc.)
# Assicurati di includere:
# - server/
# - client/build/
# - .env
# - cards.json

# Sul server, avvia il servizio
NODE_ENV=production npm start
```

## 🧪 Test delle API

### Test Automatico

Usa lo script di test creato:

```bash
# Test locale (per debug)
node test-api.js

# Test produzione
node test-api.js /ccp https://tnas.corgi-komodo.ts.net
```

### Test Manuale API

Testa gli endpoint direttamente:

```bash
# 1. Test base API
curl -X GET "https://tnas.corgi-komodo.ts.net/ccp/api/cards" \
     -H "Accept: application/json"

# 2. Test aggiunta carta nera
curl -X POST "https://tnas.corgi-komodo.ts.net/ccp/api/cards/nere" \
     -H "Content-Type: application/json" \
     -d '{"text": "Test carta ___", "buchi": 1}'

# 3. Test aggiunta carta bianca
curl -X POST "https://tnas.corgi-komodo.ts.net/ccp/api/cards/bianche" \
     -H "Content-Type: application/json" \
     -d '{"text": "Test carta bianca"}'
```

### Test Socket.IO

```bash
# Verifica che il socket endpoint risponda
curl -I "https://tnas.corgi-komodo.ts.net/ccp/ws"
```

Dovrebbe restituire status 200 o 400 (normale per socket endpoint).

## 🔍 Verifica nel Browser

1. **Apri l'app**: `https://tnas.corgi-komodo.ts.net/ccp`
2. **Controlla la console del browser** per errori
3. **Verifica le chiamate di rete** (DevTools → Network):
   - Dovrebbe vedere chiamate a `/ccp/api/cards`
   - Socket connection a `wss://tnas.corgi-komodo.ts.net/ccp/ws`

## 🚨 Troubleshooting

### Se le API non funzionano:

1. **Controlla i log del server**:
   ```bash
   # Verifica che il server sia avviato correttamente
   # Dovresti vedere:
   # " 3000"
Server running on port   # "Base path: /ccp"
   ```

2. **Verifica il BASE_PATH nel server**:
   ```bash
   # Il server dovrebbe servire su: https://tnas.corgi-komodo.ts.net/ccp
   # Non su: https://tnas.corgi-komodo.ts.net
   ```

3. **Controlla le variabili d'ambiente del client**:
   ```bash
   # Nel browser console, verifica:
   console.log('BASE_PATH:', process.env.REACT_APP_BASE_PATH);
   console.log('API_URL:', API_URL);
   ```

### Se il socket non si connette:

1. **Verifica il path del socket**:
   - Dovrebbe essere: `/ccp/ws`
   - Non: `/ccpws`

2. **Controlla la configurazione tailscale**:
   - Il server deve essere raggiungibile su porta 443
   - Il path `/ccp` deve essere configurato correttamente

## 📊 Risultati Attesi

Dopo il deploy corretto:

- ✅ **API**: `https://tnas.corgi-komodo.ts.net/ccp/api/cards`
- ✅ **Socket**: `as.corgiwss://tn-komodo.ts.net/ccp/ws`
- ✅ **App**: `https://tnas.corgi-komodo.ts.net/ccp`
- ✅ **Admin**: `https://tnas.corgi-komodo.ts.net/ccp/admin`

## 🔧 Debug Avanzato

### Log del Server

Il server ora include logging condizionale. In produzione, vedrai solo errori e info importanti:

```javascript
// Nel server.js - solo in development
logger.info('Environment:', NODE_ENV);  // Solo dev
logger.log('Debug info');               // Solo dev

// Sempre visibile
logger.error('Errore occurred');        // Sempre
logger.info('Server started');          // Sempre (se info abilitato)
```

### Test di Connessione

Per verificare che tutto sia configurato correttamente:

1. Il client in produzione dovrebbe connettersi a:
   - API: `https://tnas.corgi-komodo.ts.net/ccp/api/...`
   - Socket: `wss://tnas.corgi-komodo.ts.net/ccp/ws`

2. Non dovrebbe mai tentare di connettersi a `localhost:3000` in produzione

## ✅ Checklist Pre-Deploy

- [ ] `.env` configurato correttamente sul server
- [ ] `npm run setup` eseguito per generare variabili client
- [ ] `npm run build:client` eseguito per buildare React
- [ ] File `client/.env.production` contiene i valori corretti
- [ ] Server avviato con `NODE_ENV=production`
- [ ] Test API superati con `node test-api.js`
- [ ] App accessibile su `https://tnas.corgi-komodo.ts.net/ccp`

Se tutti i punti sono ✅, l'applicazione dovrebbe funzionare correttamente sul server!
