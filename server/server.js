require('dotenv').config();
const express = require('express');
const app = express();
const http = require('http').createServer(app);

const path = require('path');
const fs = require('fs');

const NODE_ENV = process.env.NODE_ENV || 'development';

// In development, ignora COMPLETAMENTE i valori del .env
// Usa sempre i valori di default per lo sviluppo locale
let PORT, BASE_PATH;
if (NODE_ENV === 'development') {
  PORT = 3000;
  BASE_PATH = '';
} else {
  PORT = process.env.PORT || 3000;
  BASE_PATH = process.env.BASE_PATH || '';
}

const io = require('socket.io')(http, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  path: `${BASE_PATH}/ws`
});

app.use(express.json());

/// Determina se siamo in sviluppo o in produzione (pkg)
const isDev = NODE_ENV === 'development';
const isPkg = typeof process.pkg !== 'undefined';

console.log('Environment:', NODE_ENV);
console.log('Is Development:', isDev);
console.log('Is PKG:', isPkg);

// Path per i file statici
let clientBuildPath;
if (isPkg) {
  // In pkg, i file sono dentro l'eseguibile
  clientBuildPath = path.join(path.dirname(process.execPath), 'client', 'build');
} else {
  // In sviluppo, usa il path relativo
  clientBuildPath = path.join(__dirname, '..', 'client', 'build');
}

console.log('Client build path:', clientBuildPath);


// File per salvare le carte
let CARDS_FILE;
if (isPkg) {
  CARDS_FILE = path.join(path.dirname(process.execPath), 'cards.json');
} else {
  CARDS_FILE = path.join(__dirname, 'cards.json');
}

console.log('Cards file path:', CARDS_FILE);
// Database delle carte
// Carica le carte dal file o usa quelle di default
let CARTE_NERE = [];
let CARTE_BIANCHE = [];

function loadCards() {
  try {
    if (fs.existsSync(CARDS_FILE)) {
      const data = JSON.parse(fs.readFileSync(CARDS_FILE, 'utf8'));
      CARTE_NERE = data.nere || [];
      CARTE_BIANCHE = data.bianche || [];
    } else {
      console.error(`Errore, file non trovato al percorso [${CARDS_FILE}]`);
    }
  } catch (error) {
    console.error('Errore nel caricamento delle carte:', error);
  }
}

function saveCards() {
  try {
    fs.writeFileSync(CARDS_FILE, JSON.stringify({
      nere: CARTE_NERE,
      bianche: CARTE_BIANCHE
    }, null, 2));
  } catch (error) {
    console.error('Errore nel salvataggio delle carte:', error);
  }
}

loadCards();

// ==========================================
// API ROUTES (PRIMA DELLE ROUTE STATICHE!)
// ==========================================

// API Routes per gestione carte
app.get(`${BASE_PATH}/api/cards`, (req, res) => {
  res.json({
    nere: CARTE_NERE,
    bianche: CARTE_BIANCHE
  });
});

app.post(`${BASE_PATH}/api/cards/nere`, (req, res) => {
  const { text, buchi } = req.body;
  if (!text || !buchi) {
    return res.status(400).json({ error: 'Text e buchi sono richiesti' });
  }
  
  const newCard = {
    id: CARTE_NERE.length > 0 ? Math.max(...CARTE_NERE.map(c => c.id)) + 1 : 1,
    text,
    buchi: parseInt(buchi)
  };
  
  CARTE_NERE.push(newCard);
  saveCards();
  res.json(newCard);
});

app.post(`${BASE_PATH}/api/cards/bianche`, (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: 'Text è richiesto' });
  }
  
  CARTE_BIANCHE.push(text);
  saveCards();
  res.json({ text });
});

app.put(`${BASE_PATH}/api/cards/nere/:id`, (req, res) => {
  const id = parseInt(req.params.id);
  const { text, buchi } = req.body;
  
  const index = CARTE_NERE.findIndex(c => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_NERE[index] = { id, text, buchi: parseInt(buchi) };
  saveCards();
  res.json(CARTE_NERE[index]);
});

app.put(`${BASE_PATH}/api/cards/bianche/:index`, (req, res) => {
  const index = parseInt(req.params.index);
  const { text } = req.body;
  
  if (index < 0 || index >= CARTE_BIANCHE.length) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_BIANCHE[index] = text;
  saveCards();
  res.json({ text });
});

app.delete(`${BASE_PATH}/api/cards/nere/:id`, (req, res) => {
  const id = parseInt(req.params.id);
  const index = CARTE_NERE.findIndex(c => c.id === id);
  
  if (index === -1) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_NERE.splice(index, 1);
  saveCards();
  res.json({ success: true });
});

app.delete(`${BASE_PATH}/api/cards/bianche/:index`, (req, res) => {
  const index = parseInt(req.params.index);
  
  if (index < 0 || index >= CARTE_BIANCHE.length) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_BIANCHE.splice(index, 1);
  saveCards();
  res.json({ success: true });
});


// ==========================================
// SOCKET.IO
// ==========================================

const rooms = new Map();

class Room {
  constructor(code, hostId, hostName) {
    this.code = code;
    this.players = new Map();
    this.masterId = null;
    this.currentBlackCard = null;
    this.submissions = new Map();
    this.gameState = "lobby";
    this.masterVotes = new Map();
    this.kickVotes = new Map();
    this.usedBlackCards = [];
    this.usedWhiteCards = []; // <-- QUESTA RIGA ERA MANCANTE O DOPO addPlayer

    this.addPlayer(hostId, hostName, true); // Deve essere DOPO l'inizializzazione
  }

  addPlayer(id, name, isHost = false) {
    this.players.set(id, {
      id,
      name,
      score: 0,
      isHost,
      isMaster: false,
      hand: [],
      kicked: false,
    });
    this.dealCards(id);
  }

  dealCards(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    const availableCards = CARTE_BIANCHE.filter(
      (card) => !this.usedWhiteCards.includes(card)
    );

    while (player.hand.length < 10 && availableCards.length > 0) {
      const randomIndex = Math.floor(Math.random() * availableCards.length);
      const card = availableCards[randomIndex];
      player.hand.push({ id: Math.random(), text: card });
      this.usedWhiteCards.push(card);
      availableCards.splice(randomIndex, 1);
    }
  }

  drawNewCard(playerId) {
    const player = this.players.get(playerId);
    if (!player) return null;

    const availableCards = CARTE_BIANCHE.filter(
      (card) => !this.usedWhiteCards.includes(card)
    );

    if (availableCards.length === 0) {
      this.usedWhiteCards = [];
      return this.drawNewCard(playerId);
    }

    const randomIndex = Math.floor(Math.random() * availableCards.length);
    const card = availableCards[randomIndex];
    const newCard = { id: Math.random(), text: card };
    player.hand.push(newCard);
    this.usedWhiteCards.push(card);

    return newCard;
  }

  startMasterVoting() {
    this.gameState = "voting";
    this.masterVotes.clear();
  }

  voteMaster(voterId, candidateId) {
    this.masterVotes.set(voterId, candidateId);

    const activePlayers = Array.from(this.players.values()).filter(
      (p) => !p.kicked
    );
    if (this.masterVotes.size === activePlayers.length) {
      const votes = {};
      this.masterVotes.forEach((candidateId) => {
        votes[candidateId] = (votes[candidateId] || 0) + 1;
      });

      const winnerId = Object.keys(votes).reduce((a, b) =>
        votes[a] > votes[b] ? a : b
      );

      this.players.forEach((player) => {
        player.isMaster = player.id === winnerId;
      });

      this.masterId = winnerId;
      return winnerId;
    }

    return null;
  }

  startRound() {
    this.gameState = "playing";
    this.submissions.clear();

    const availableCards = CARTE_NERE.filter(
      (card) => !this.usedBlackCards.includes(card.id)
    );

    if (availableCards.length === 0) {
      this.usedBlackCards = [];
      return this.startRound();
    }

    const randomIndex = Math.floor(Math.random() * availableCards.length);
    this.currentBlackCard = availableCards[randomIndex];
    this.usedBlackCards.push(this.currentBlackCard.id);
  }

  submitCards(playerId, cardIds) {
    const player = this.players.get(playerId);
    if (!player || player.isMaster || player.kicked) return false;

    const selectedCards = cardIds
      .map((id) => player.hand.find((card) => card.id === id))
      .filter(Boolean);

    if (selectedCards.length !== this.currentBlackCard.buchi) return false;

    this.submissions.set(playerId, selectedCards);

    // Remove used cards and draw new ones
    player.hand = player.hand.filter(
      (card) => !selectedCards.some((selected) => selected.id === card.id)
    );

    selectedCards.forEach(() => {
      this.drawNewCard(playerId);
    });

    const activePlayers = Array.from(this.players.values()).filter(
      (p) => !p.isMaster && !p.kicked
    );

    return this.submissions.size === activePlayers.length;
  }

  selectWinner(playerId) {
    const player = this.players.get(playerId);
    if (!player) return false;

    player.score += 1;

    // Rotate master
    const activePlayers = Array.from(this.players.values()).filter(
      (p) => !p.kicked
    );
    const currentMasterIndex = activePlayers.findIndex((p) => p.isMaster);
    const nextMasterIndex = (currentMasterIndex + 1) % activePlayers.length;

    this.players.forEach((p) => {
      p.isMaster = false;
    });

    activePlayers[nextMasterIndex].isMaster = true;
    this.masterId = activePlayers[nextMasterIndex].id;

    return true;
  }

  voteKick(voterId, targetId) {
    if (!this.kickVotes.has(targetId)) {
      this.kickVotes.set(targetId, new Set());
    }
    this.kickVotes.get(targetId).add(voterId);

    const activePlayers = Array.from(this.players.values()).filter(
      (p) => !p.kicked
    ).length;
    const votesNeeded = Math.ceil(activePlayers / 2);

    if (this.kickVotes.get(targetId).size >= votesNeeded) {
      const player = this.players.get(targetId);
      if (player) {
        player.kicked = true;
      }
      this.kickVotes.delete(targetId);
      return true;
    }

    return false;
  }

  getState() {
    return {
      code: this.code,
      players: Array.from(this.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        isMaster: p.isMaster,
        isHost: p.isHost,
        kicked: p.kicked,
      })),
      masterId: this.masterId,
      blackCard: this.currentBlackCard,
      gameState: this.gameState,
      submissionsCount: this.submissions.size,
    };
  }
}

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("createRoom", ({ playerName }) => {
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const room = new Room(roomCode, socket.id, playerName);
    rooms.set(roomCode, room);

    socket.join(roomCode);
    socket.emit("roomCreated", {
      roomCode,
      playerId: socket.id,
      room: room.getState(),
    });
  });

  socket.on("joinRoom", ({ roomCode, playerName }) => {
    const room = rooms.get(roomCode);
    if (!room) {
      socket.emit("error", { message: "Stanza non trovata" });
      return;
    }

    room.addPlayer(socket.id, playerName);
    socket.join(roomCode);

    io.to(roomCode).emit("playerJoined", room.getState());
    socket.emit("joinedRoom", {
      playerId: socket.id,
      room: room.getState(),
      hand: room.players.get(socket.id).hand,
    });
  });

  socket.on("startMasterVoting", ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    room.startMasterVoting();
    io.to(roomCode).emit("masterVotingStarted", room.getState());
  });

  socket.on('voteMaster', ({ roomCode, candidateId }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const winnerId = room.voteMaster(socket.id, candidateId);
    
    // Invia i voti aggiornati a tutti
    const votes = {};
    room.masterVotes.forEach((candidateId, voterId) => {
      votes[voterId] = candidateId;
    });
    
    io.to(roomCode).emit('masterVoteReceived', { votes, room: room.getState() });
    
    if (winnerId) {
      room.startRound();
      io.to(roomCode).emit('roundStarted', room.getState());
    }
  });

  socket.on("submitCards", ({ roomCode, cardIds }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const allSubmitted = room.submitCards(socket.id, cardIds);

    io.to(roomCode).emit("cardsSubmitted", room.getState());

    if (allSubmitted) {
      room.gameState = "judging";
      const submissions = Array.from(room.submissions.entries()).map(
        ([playerId, cards]) => ({
          playerId,
          cards,
        })
      );
      io.to(roomCode).emit("judgingPhase", {
        ...room.getState(),
        submissions,
      });
    }
  });

  socket.on("selectWinner", ({ roomCode, winnerId }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    room.selectWinner(winnerId);

    const winnerName = room.players.get(winnerId).name;
    io.to(roomCode).emit("winnerSelected", {
      winnerId,
      winnerName,
      room: room.getState(),
    });

    setTimeout(() => {
      room.startRound();
      io.to(roomCode).emit("roundStarted", room.getState());

      // Invia le carte a tutti i giocatori non-master
      room.players.forEach((player, playerId) => {
        if (!player.isMaster && !player.kicked) {
          io.to(playerId).emit("handUpdate", { hand: player.hand });
        }
      });
    }, 3000);
  });

  socket.on("forceJudging", ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const player = room.players.get(socket.id);
    if (!player || !player.isMaster) return;

    room.gameState = "judging";
    const submissions = Array.from(room.submissions.entries()).map(
      ([playerId, cards]) => ({
        playerId,
        cards,
      })
    );

    io.to(roomCode).emit("judgingPhase", {
      ...room.getState(),
      submissions,
    });
  });

  socket.on('voteKick', ({ roomCode, targetId }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const kicked = room.voteKick(socket.id, targetId);
    
    // Conta i voti per questo target
    const voteCount = room.kickVotes.get(targetId)?.size || 0;
    
    if (kicked) {
      io.to(roomCode).emit('playerKicked', {
      targetId,
      room: room.getState()
      });
    } else {
      io.to(roomCode).emit('kickVoteReceived', {
      votes: voteCount,
      targetId
      });
    }
  });

  socket.on("requestHand", ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const player = room.players.get(socket.id);
    if (!player) return;

    socket.emit("handUpdate", { hand: player.hand });
  });

  socket.on("leaveRoom", ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    room.players.delete(socket.id);
    socket.leave(roomCode);

    if (room.players.size === 0) {
      rooms.delete(roomCode);
    } else {
      io.to(roomCode).emit("playerLeft", room.getState());
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);

    rooms.forEach((room, roomCode) => {
      if (room.players.has(socket.id)) {
        room.players.delete(socket.id);

        if (room.players.size === 0) {
          rooms.delete(roomCode);
        } else {
          io.to(roomCode).emit("playerLeft", room.getState());
        }
      }
    });
  });
});


// ==========================================
// SERVE STATIC FILES
// ==========================================

if (isPkg) {
  // In pkg, servire i file statici dall'eseguibile
  const serveStatic = require('serve-static');
  
  if (BASE_PATH) {
    app.use(BASE_PATH, serveStatic(clientBuildPath));
  } else {
    app.use(serveStatic(clientBuildPath));
  }
  
  // Catchall per SPA
  app.use((req, res) => {
    res.sendFile(path.join(clientBuildPath, 'index.html'));
  });
} else {
  // In sviluppo, usa express.static standard
  if (BASE_PATH) {
    app.use(BASE_PATH, express.static(clientBuildPath));
  } else {
    app.use(express.static(clientBuildPath));
  }
  
  // Catchall per SPA (escludi socket.io)
  app.use((req, res, next) => {
    // Non intercettare le richieste socket.io
    if (req.url.includes('/socket.io/')) {
      return next();
    }
    
    const indexPath = path.join(clientBuildPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).send(`
        <h1>Client build not found</h1>
        <p>Please run: <code>npm run build</code> in the client directory</p>
        <p>Looking for: ${indexPath}</p>
      `);
    }
  });
}


// ==========================================
// START SERVER
// ==========================================

http.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Base path: ${BASE_PATH || '/'}`);
  console.log(`Environment: ${NODE_ENV}`);
  console.log(`Access the app at: http://localhost:${PORT}${BASE_PATH}`);
});
