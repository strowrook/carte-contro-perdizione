# Guida al Debug con Visual Studio Code

## Configurazione del Debug

Ho configurato il tuo progetto per il debug con Visual Studio Code. Ecco cosa ho creato:

### File di Configurazione Creati

1. **`.vscode/launch.json`** - Configurazioni per il debug
2. **`.vscode/settings.json`** - Impostazioni dell'editor
3. **`.vscode/tasks.json`** - Task automatizzati
4. **`.vscode/extensions.json`** - Estensioni consigliate

## Come Usare il Debug

### 1. Debug del Server (Raccomandato)

Per fare il debug del server Node.js/Express:

1. Apri il file `server/server.js` in VSCode
2. Posiziona un breakpoint cliccando sulla gutter a sinistra del numero di riga
3. Premi `F5` o vai su `Run > Start Debugging`
4. Seleziona **"Debug Server (nodemon)"** dalla lista
5. Il server si avvierà in modalità debug e si riavvierà automaticamente ai cambi

### 2. Debug del Client React

Per fare il debug del client React:

1. Premi `F5` o vai su `Run > Start Debugging`
2. Seleziona **"Debug Client (React)"** dalla lista
3. Il client React si avvierà sulla porta 3001

### 3. Debug con Attach

Se hai già un server in esecuzione:

1. Avvia il server con: `node --inspect-brk=9229 server/server.js`
2. Premi `F5` e seleziona **"Debug Attach (Node)"**

## Utilizzo delle Task

Puoi anche utilizzare le task predefinite tramite `Ctrl/Cmd + Shift + P` > "Tasks: Run Task":

- **Install Dependencies** - Installa tutte le dipendenze
- **Build Client** - Compila il client React
- **Start Server (Dev)** - Avvia il server in modalità sviluppo
- **Start Client (React)** - Avvia il client React
- **Debug Server** - Avvia il server con debug

## Configurazioni Disponibili

### launch.json

- **Debug Server (nodemon)** - Avvia il server con nodemon per hot reload
- **Debug Server (node)** - Avvia il server con node normale
- **Debug Client (React)** - Avvia il client React sulla porta 3001
- **Debug Attach (Node)** - Si collega a un processo Node.js già in esecuzione

### Comandi di Debug Utili

- `F5` - Avvia/continua debug
- `Shift + F5` - Ferma debug
- `F9` - Attiva/disattiva breakpoint
- `F10` - Step over
- `F11` - Step into
- `Shift + F11` - Step out

## Risoluzione Problemi

### Il Debug Non Si Avvia

1. Verifica che il server non sia già in esecuzione
2. Controlla che le dipendenze siano installate: `npm run install:all`
3. Assicurati di aver selezionato la configurazione corretta

### I Breakpoint Non Funzionano

1. Verifica che il file sia salvato
2. Controlla che il debug sia attivo (icona verde nella barra di stato)
3. Riavvia il debug se necessario

### Socket.IO Debug

Per fare debug del codice Socket.IO:
1. Posiziona breakpoint nei gestori degli eventi in `server/server.js`
2. Utilizza la console del browser per interagire con l'app
3. I breakpoint si attiveranno quando gli eventi vengono triggerati

## Note Aggiuntive

- Il server gira sulla porta 3000
- Il client React gira sulla porta 3001 (quando avviato separatamente)
- I file statici del client vengono serviti dal server in produzione
- Il server si riavvia automaticamente con nodemon quando modifichi i file

## Estensioni Consigliate

Le seguenti estensioni sono consigliate nel file `extensions.json`:
- TypeScript support
- Tailwind CSS IntelliSense
- ESLint
- Auto Rename Tag
- Path IntelliSense
- JSON/YAML support
- Nodemon support
