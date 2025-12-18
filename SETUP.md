# 🎮 Setup Carte Contro la Perdizione

## Configurazione dell'Ambiente

Questo progetto è configurato per funzionare sia in **sviluppo locale** che in **produzione**.

### File di Configurazione Chiave

#### `.env` (Root)

- **BASE_PATH**: Path dove l'app è hostata (default: `/` per dev)
- **PORT**: Porta del server (default: `3000`)
- **PRODUCTION_URL**: URL per il build di produzione
- **NODE_ENV**: `development` o `production`

### Configurazione per Development Locale

In modalità development:

- **BASE_PATH** deve essere `/`
- **NODE_ENV** deve essere `development`
- **REACT_APP_BASE_PATH** nel client deve essere `/`

**Stato attuale**: ✅ Configurato correttamente

File `.env` attuale:
```
BASE_PATH=/
PORT=3000
PRODUCTION_URL=https://tnas.corgi-komodo.ts.net
NODE_ENV=development
```

### Configurazione per Produzione

Se deployate su un path diverso (es: `/ccp`), modificate:

1. **File `.env`**:
2. 
```bash
BASE_PATH=/ccp
PORT=3000
PRODUCTION_URL=https://tuodominio.com
NODE_ENV=production
```

1. **Rigenerare i file `.env` del client**:
```bash
node scripts/setup-env.js
```

1. **Ricostruire il client**:
```bash
cd client && npm run build
```

1. **Avviare il server**:
```bash
npm start
```

## Come Avviare il Progetto

### Opzione 1: Development Mode (Consigliato per sviluppo)

```bash
npm run dev
```

- Server avvia con nodemon (auto-reload su cambiamenti)
- BASE_PATH automaticamente `/`
- Client già buildato

Accedi a: **http://localhost:3000**

### Opzione 2: Production Mode (Come in deployment)

```bash
npm start
```

- Server avvia una volta sola
- NODE_ENV=production
- Client già buildato

Accedi a: **http://localhost:3000**

### Opzione 3: Client in Development React

Per sviluppare il client con hot-reload React:

**Terminal 1** - Avviare il server:
```bash
npm run dev
```

**Terminal 2** - Avviare il client React:
```bash
npm run client
```

Questo avvia il dev server React su **http://localhost:3000** con hot module replacement.

## Logica della Configurazione

### Server (Node.js)

Nel file `server.js`:
```javascript
// In development, sempre usa '/', altrimenti leggi dal .env
const BASE_PATH = NODE_ENV === 'development' ? '' : (process.env.BASE_PATH || '');
```

**Questo assicura che:**
- Se `NODE_ENV === 'development'`, il BASE_PATH è sempre `/` (indipendentemente dal `.env`)
- Se `NODE_ENV === 'production'`, usa il valore dal `.env`

### Client (React)

Nel file `setup-env.js`:
```javascript
// In development, usa sempre '/', in production usa il valore del .env
const BASE_PATH_DEV = NODE_ENV === 'development' ? '/' : BASE_PATH_CONFIG;
const BASE_PATH_PROD = BASE_PATH_CONFIG || '/';
```

**Questo assicura che:**
- In development: `.env` ha `REACT_APP_BASE_PATH=/`
- In production: `.env.production` ha `REACT_APP_BASE_PATH={valore dal .env}`

## Verifica della Configurazione

### Controllare che tutto sia corretto

1. **Verificare il log del server**:
   ```
   Environment: development
   Base path: /
   Access the app at: http://localhost:3000
   ```

2. **Verificare i file .env del client**:
   - `client/.env`: deve avere `REACT_APP_BASE_PATH=/`
   - `client/.env.production`: deve avere il BASE_PATH desiderato

3. **Socket.io funziona**:
   - Aprire http://localhost:3000
   - Aprire DevTools → Console
   - Non dovrebbero esserci errori di connessione Socket.io

## Troubleshooting

### Problema: "Socket.io non si connette"
**Soluzione**: Verificare che il path di Socket.io sia corretto nel browser console.

### Problema: "Client servito da /ccp anziché /"
**Soluzione**: 
1. Controllare il file `.env` della root
2. Eseguire `npm run build:client` per ricostruire
3. Assicurarsi che NODE_ENV sia `development`

### Problema: "CSS non carica" o "File 404"
**Soluzione**: Ricostruire il client con:
```bash
npm run build:client
```

## Script Disponibili

### Root
- `npm start` - Avviare il server in production mode
- `npm run dev` - Avviare il server in development mode con nodemon
- `npm run client` - Avviare il client React (richiedere server già in esecuzione)
- `npm run build:client` - Compilare il client React
- `npm install:all` - Installare le dipendenze di server e client
- `npm run setup` - Setup iniziale (genera .env del client)

### Server
```bash
cd server
npm start      # Avviare il server
npm run dev    # Avviare con nodemon
```

### Client
```bash
cd client
npm start      # Avviare il dev server React
npm run build  # Compilare per produzione
npm test       # Eseguire i test
```

## Deployment

Per deployare su un server remoto con BASE_PATH `/ccp`:

1. Modificare `.env`:
   ```
   BASE_PATH=/ccp
   ```

2. Rigenerare i file di configurazione:
   ```bash
   node scripts/setup-env.js
   ```

3. Ricostruire il client:
   ```bash
   npm run build:client
   ```

4. Avviare il server:
   ```bash
   npm start
   ```

5. Accedere a: `https://tuodominio.com/ccp`

---

**Ultimo aggiornamento**: 15 Dicembre 2025
