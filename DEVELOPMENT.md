# Guida Sviluppo - Carte Contro la Perdizione

## 📋 Configurazione del Progetto

### Durante lo Sviluppo Locale

Quando lavori in **development locale**, il sistema è configurato per:

- **BASE_PATH**: Sempre `/` (ignorato il valore nel .env)
- **API**: http://localhost:3000
- **NODE_ENV**: `development`

Il file `.env` nella root ha:
```dotenv
BASE_PATH=/
PORT=3000
PRODUCTION_URL=https://tnas.corgi-komodo.ts.net
NODE_ENV=development
```

**Durante lo sviluppo:**
- Il server legge dal `.env` ma **ignora BASE_PATH** quando `NODE_ENV=development`
- Il client è sempre buildato con `REACT_APP_BASE_PATH=/`
- Puoi usare `npm run dev` (nodemon) o `npm start`

### Durante il Deploy in Produzione

Quando fai il **deploy sul server**, il sistema:

1. **Legge il `.env`** e usa i valori di `BASE_PATH` e `PRODUCTION_URL`
2. **Rebuilda il client** con il corretto `BASE_PATH`
3. **Impacchetta tutto** in una cartella `dist/` con i file necessari

Il `.env` per la produzione dovrebbe avere:
```dotenv
BASE_PATH=/ccp
PORT=3000
PRODUCTION_URL=https://tuas.corgi-komodo.ts.net
NODE_ENV=production
```

## 🚀 Workflow di Sviluppo

### 1. Avviare il Server
```bash
cd /Users/francesco/dev/carte-contro-perdizione

# Opzione A: Modalità watch (reloads on file change)
npm run dev

# Opzione B: Modalità statica
npm start
```

Il server sarà disponibile a: **http://localhost:3000**

### 2. Avviare il Client (opzionale, per sviluppo React)
Se vuoi lavorare al client React con hot reload:
```bash
cd client
npm start
```

Il client avrà hot reload e sarà disponibile su una porta diversa (solitamente 3001).
Modificherà automaticamente il proxy nel `package.json` (impostato a http://0.0.0.0:3000).

### 3. Build del Client (per la produzione)
```bash
cd client
npm run build
```

Questo crea la cartella `build/` con il client ottimizzato. Il BASE_PATH usato dipende dalla configurazione del `.env` e dagli script di setup.

## 🔨 Script Disponibili

### Root del Progetto

```bash
npm run dev           # Avvia il server in development mode (nodemon)
npm start             # Avvia il server in production mode (node)
npm run client        # Avvia il client React con hot reload (da usare per sviluppo)
npm run build:client  # Builda il client
npm run install:all   # Installa dipendenze server + client
npm run install:server # Installa dipendenze server
npm run install:client # Installa dipendenze client
npm run setup         # Setup automatico (configurazione environment)
npm run build         # Build completo per la produzione
npm run package       # Crea l'eseguibile con pkg (full deploy package)
```

### Configurazione

```bash
node scripts/setup.js         # Setup automatico
node scripts/setup-env.js     # Genera .env del client dal .env principale
node scripts/setup-package.js # Aggiorna package.json del client
```

## 🎯 Come Funziona la Configurazione

### Setup Environment (`setup-env.js`)

Questo script legge il `.env` principale e genera i file `.env` del client:

- **In development** (`NODE_ENV=development`):
  - `.env`: `REACT_APP_BASE_PATH=/`
  - `.env.production`: `REACT_APP_BASE_PATH=/`
  
- **In production** (`NODE_ENV=production`):
  - `.env`: `REACT_APP_BASE_PATH=${BASE_PATH}`
  - `.env.production`: `REACT_APP_BASE_PATH=${BASE_PATH}`

### Setup Script (`setup.js`)

- Se `NODE_ENV=development`: Genera solo i file `.env` del client (con BASE_PATH=/)
- Se `NODE_ENV=production`: Esegue il setup completo (env + package.json)

### Build Script (`build.js`)

- Esegue `setup.js` per configurare l'environment
- Builda il client React con `npm run build`
- Il client viene buildato con il `REACT_APP_BASE_PATH` corretto

### Package Script (`package.js`)

- Esegue `build.js` per il build
- Pulisce la cartella `dist/`
- Copia l'eseguibile Node.js (pkg)
- Copia i file statici del client
- Copia il database `cards.json`
- Crea il file `.env` con la configurazione di produzione
- Crea lo script di avvio `start.sh`

## 📝 Logica del BASE_PATH

### Durante lo Sviluppo

Il `BASE_PATH` nel `.env` viene **completamente ignorato**:

```javascript
// server.js
const BASE_PATH = NODE_ENV === 'development' ? '' : (process.env.BASE_PATH || '');
```

Se `NODE_ENV=development`, il BASE_PATH è sempre vuoto (`/`).

### Durante il Deploy

Il `BASE_PATH` dal `.env` viene **usato completamente**:

Se `NODE_ENV=production`, usa il valore di `process.env.BASE_PATH`.

Esempio:
- `.env` ha `BASE_PATH=/ccp`
- Il server sarà disponibile a: `http://server.com/ccp`
- Il client sarà buildato con il route base `/ccp`

## ✅ Checklist Pre-Deploy

Prima di deployare in produzione:

- [ ] Verifica che il `.env` abbia la configurazione corretta
- [ ] `npm run setup` per configurare l'environment
- [ ] `npm run build` per buildare il client
- [ ] Testa localmente: `npm start` (con NODE_ENV che riflette la produzione)
- [ ] `npm run package` per creare il package final

## 📦 Struttura della Deploy

Quando esegui `npm run package`, viene creata la cartella `dist/` con:

```
dist/
├── carte-perdizione      # Eseguibile compilato
├── client/
│   └── build/           # File statici React
├── cards.json           # Database delle carte
├── .env                 # Configurazione per il server
├── start.sh             # Script di avvio
└── README.md            # Istruzioni per il deploy
```

Questa cartella contiene **tutto** quello che serve per deployare l'app.

## 🐛 Troubleshooting

### Il server non si avvia

1. Verifica che la porta 3000 sia libera: `lsof -i :3000`
2. Verifica che il `.env` esista
3. Verifica i permessi sulla cartella

### Il client non carica

1. Verifica che il server stia servendo i file: `curl http://localhost:3000`
2. Controlla che la cartella `client/build` esista
3. Verifica i log del server

### BASE_PATH non funziona

1. Verifica che `NODE_ENV=production` sia impostato nel `.env`
2. Ripeti il `npm run setup` per rigenerare i file `.env` del client
3. Ripeti il `npm run build` per rebuildar il client

---

**Domande?** Leggi il README.md principale o controlla gli script in `scripts/`.
