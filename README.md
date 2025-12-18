# Carte Contro la Perdizione

Carte Contro la Perdizione: il Gioco

## Install & Build

First run:

```bash
npm run install:all
npm run build:client
```

## Run

Execute this if you want to run

```bash
npm run start
```

## Debug

Execute this if you want to debug

```bash
npm run dev-start
```

## Build executables with ```pkg```

Before proceeding the build of the package, install ```pkg```:

```bash
npm install -g pkg
```

Then, to build the package
.
.
.

## Workflow completo da Claude

### 1. Setup iniziale (genera tutti i file di config)

npm run setup

### 2. Sviluppo locale

npm run dev          # Terminal 1: server
npm run client       # Terminal 2: client

### 3. Build per produzione

npm run build:all


### 4. Crea eseguibile

npm run package

### 5. Deploy sul server

scp -r dist/* user@server:/opt/carte-perdizione/

## Struttura cartelle finale

```txt
carte-contro-perdizione/
├── server/
│   ├── server.js
│   └── cards.json
├── client/
│   ├── src/
│   ├── public/
│   └── build/          (generato da npm run build)
├── scripts/
│   ├── setup.js
│   ├── build.js
│   └── package.js
├── dist/               (generato da npm run package)
│   ├── carte-perdizione
│   ├── client/
│   │   └── build/
│   ├── .env
│   └── README.md
├── .env
└── package.json
```