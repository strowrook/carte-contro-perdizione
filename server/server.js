require('dotenv').config();
const express = require('express');
const app = express();
const http = require('http').createServer(app);

const path = require('path');
const fs = require('fs');



const NODE_ENV = process.env.NODE_ENV || 'development';


// Porta del server (usa sempre la variabile d'ambiente)
const PORT = process.env.PORT || 3000;


// Sistema di logging condizionale
const logger = {
  log: (...args) => {
    console.log(...args);
  },
  error: (...args) => {
    console.error(...args);
  },
  warn: (...args) => {
    console.warn(...args);
  },
  info: (...args) => {
    console.info(...args);
  }
};


const io = require('socket.io')(http, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  path: '/ws'
});


app.use(express.json());

// ==========================================
// API ROUTES - GESTIONE CARTE
// ==========================================


// API Routes per gestione carte
app.get('/api/cards', (req, res) => {
  res.json({
    nere: CARTE_NERE,
    bianche: CARTE_BIANCHE
  });
});

app.post('/api/cards/nere', (req, res) => {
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

app.post('/api/cards/bianche', (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: 'Text è richiesto' });
  }
  
  CARTE_BIANCHE.push(text);
  saveCards();
  res.json({ text });
});

app.put('/api/cards/nere/:id', (req, res) => {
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

app.put('/api/cards/bianche/:index', (req, res) => {
  const index = parseInt(req.params.index);
  const { text } = req.body;
  
  if (index < 0 || index >= CARTE_BIANCHE.length) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_BIANCHE[index] = text;
  saveCards();
  res.json({ text });
});

app.delete('/api/cards/nere/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = CARTE_NERE.findIndex(c => c.id === id);
  
  if (index === -1) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_NERE.splice(index, 1);
  saveCards();
  res.json({ success: true });
});

app.delete('/api/cards/bianche/:index', (req, res) => {
  const index = parseInt(req.params.index);
  
  if (index < 0 || index >= CARTE_BIANCHE.length) {
    return res.status(404).json({ error: 'Carta non trovata' });
  }
  
  CARTE_BIANCHE.splice(index, 1);
  saveCards();
  res.json({ success: true });
});

/// Determina se siamo in sviluppo o in produzione (pkg)
const isDev = NODE_ENV === 'development';
const isPkg = typeof process.pkg !== 'undefined';


logger.info('Environment:', NODE_ENV);
logger.info('Is Development:', isDev);
logger.info('Is PKG:', isPkg);

// Path per i file statici
let clientBuildPath;
if (isPkg) {
  // In pkg, i file sono dentro l'eseguibile
  clientBuildPath = path.join(path.dirname(process.execPath), 'client', 'build');
} else {
  // In sviluppo, usa il path relativo
  clientBuildPath = path.join(__dirname, '..', 'client', 'build');
}

logger.info('Client build path:', clientBuildPath);


// File per salvare le carte
let CARDS_FILE;
if (isPkg) {
  CARDS_FILE = path.join(path.dirname(process.execPath), 'cards.json');
} else {
  CARDS_FILE = path.join(__dirname, 'cards.json');
}

logger.info('Cards file path:', CARDS_FILE);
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
      logger.error(`File carte non trovato al percorso [${CARDS_FILE}]`);
    }
  } catch (error) {
    logger.error('Errore nel caricamento delle carte:', error.message);
  }
}

function saveCards() {
  try {
    fs.writeFileSync(CARDS_FILE, JSON.stringify({
      nere: CARTE_NERE,
      bianche: CARTE_BIANCHE
    }, null, 2));
    logger.info('Carte salvate con successo');
  } catch (error) {
    logger.error('Errore nel salvataggio delle carte:', error.message);
  }
}


loadCards();

// ==========================================
// SOCKET.IO
// ==========================================

const rooms = new Map();


class Room {
  constructor(code, hostId, hostName, isEmpty = false) {
    this.code = code;
    this.players = new Map();
    this.disconnectedPlayers = new Map(); // Track temporarily disconnected players
    this.masterId = null;
    this.currentBlackCard = null;
    this.submissions = new Map();
    this.gameState = "lobby";
    this.masterVotes = new Map();
    this.kickVotes = new Map();
    this.usedBlackCards = [];
    this.usedWhiteCards = [];
    this.hostId = hostId;
    this.disconnectTimeout = null;
    this.RECONNECT_TIMEOUT = 30000; // 30 seconds
    this.isEmpty = isEmpty; // Track if this is an empty room for board display

    // Only add player if not an empty room
    if (!isEmpty) {
      this.addPlayer(hostId, hostName, true);
    }
  }

  addPlayer(id, name, isHost = false) {
    // For empty rooms, if no players exist, make the first player the host
    if (this.isEmpty && this.players.size === 0) {
      isHost = true;
    }
    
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

  // Handle temporary disconnection with timeout
  handleDisconnection(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    // Move player to disconnected list temporarily
    this.disconnectedPlayers.set(playerId, {
      ...player,
      disconnectedAt: Date.now()
    });

    // Clear any existing timeout for this player
    if (this.disconnectTimeout && this.disconnectTimeout[playerId]) {
      clearTimeout(this.disconnectTimeout[playerId]);
    }

    // Set timeout for permanent removal
    if (!this.disconnectTimeout) {
      this.disconnectTimeout = {};
    }

    this.disconnectTimeout[playerId] = setTimeout(() => {
      this.permanentlyRemovePlayer(playerId);
    }, this.RECONNECT_TIMEOUT);
  }

  // Attempt to reconnect a player with new socket ID
  reconnectPlayer(oldPlayerId, newSocketId, playerName) {
    const disconnectedPlayer = this.disconnectedPlayers.get(oldPlayerId);
    
    // Check if player was disconnected and can reconnect
    if (!disconnectedPlayer) {
      return { success: false, message: 'Player not found or already permanently removed' };
    }

    // Clear the timeout
    if (this.disconnectTimeout && this.disconnectTimeout[oldPlayerId]) {
      clearTimeout(this.disconnectTimeout[oldPlayerId]);
      delete this.disconnectTimeout[oldPlayerId];
    }

    // Remove old player from disconnected list
    this.disconnectedPlayers.delete(oldPlayerId);

    // Create new player object with updated ID
    const reconnectedPlayer = {
      ...disconnectedPlayer,
      id: newSocketId,
      name: playerName || disconnectedPlayer.name, // Use provided name or keep existing
      disconnectedAt: undefined // Remove disconnection timestamp
    };

    // Add player with new socket ID
    this.players.set(newSocketId, reconnectedPlayer);

    // Clean up old socket ID if it exists in players map
    if (this.players.has(oldPlayerId)) {
      this.players.delete(oldPlayerId);
    }

    return { 
      success: true, 
      player: reconnectedPlayer,
      hand: reconnectedPlayer.hand,
      oldPlayerId: oldPlayerId
    };
  }

  // Permanently remove a player (called after timeout)
  permanentlyRemovePlayer(playerId) {
    // Remove from both active players and disconnected players
    this.players.delete(playerId);
    this.disconnectedPlayers.delete(playerId);
    
    if (this.disconnectTimeout && this.disconnectTimeout[playerId]) {
      clearTimeout(this.disconnectTimeout[playerId]);
      delete this.disconnectTimeout[playerId];
    }

    // If this was the master, reset masterId
    if (this.masterId === playerId) {
      this.masterId = null;
    }
  }

  // Clean up all timeouts when room is destroyed
  cleanupTimeouts() {
    if (this.disconnectTimeout) {
      Object.values(this.disconnectTimeout).forEach(timeout => {
        clearTimeout(timeout);
      });
      this.disconnectTimeout = {};
    }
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
      this.masterVotes.forEach((votedCandidateId) => {
        votes[votedCandidateId] = (votes[votedCandidateId] || 0) + 1;
      });

      const winnerId = Object.keys(votes).reduce((a, b) =>
        votes[a] > votes[b] ? a : b
      );

      // Sincronizza correttamente isMaster e masterId
      this.players.forEach((player) => {
        player.isMaster = player.id === winnerId;
      });

      this.masterId = winnerId;
      this.masterVotes.clear(); // Reset voti dopo l'elezione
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
    // Clean up disconnectedPlayers that no longer exist in the disconnectedPlayers map
    const activeDisconnectedPlayers = new Map();
    for (const [playerId, playerData] of this.disconnectedPlayers.entries()) {
      // Only include players that are actually still in the disconnectedPlayers map
      if (this.disconnectedPlayers.has(playerId)) {
        activeDisconnectedPlayers.set(playerId, playerData);
      }
    }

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
      disconnectedPlayers: Array.from(activeDisconnectedPlayers.values()).map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        isMaster: p.isMaster,
        isHost: p.isHost,
        kicked: p.kicked,
        disconnectedAt: p.disconnectedAt,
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
  // Add socket to tracking for cleanup
  socket.data.isConnected = true;

  socket.on("createRoom", ({ playerName }) => {
    try {
      // Validate input
      if (!playerName || typeof playerName !== 'string' || playerName.trim().length === 0) {
        socket.emit("error", { message: "Nome giocatore non valido" });
        return;
      }

      const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const room = new Room(roomCode, socket.id, playerName.trim(), false);
      rooms.set(roomCode, room);

      socket.join(roomCode);
      socket.emit("roomCreated", {
        roomCode,
        playerId: socket.id,
        room: room.getState(),
      });

    } catch (error) {
      logger.error("Errore nella creazione stanza:", error.message);
      socket.emit("error", { message: "Errore interno nella creazione della stanza" });
    }
  });

  socket.on("createEmptyRoom", () => {
    try {
      const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const room = new Room(roomCode, socket.id, null, true); // Empty room
      rooms.set(roomCode, room);

      socket.join(roomCode);
      socket.emit("emptyRoomCreated", {
        roomCode,
        room: room.getState(),
      });

    } catch (error) {
      logger.error("Errore nella creazione stanza vuota:", error.message);
      socket.emit("error", { message: "Errore interno nella creazione della stanza vuota" });
    }
  });


  socket.on("joinRoom", ({ roomCode, playerName }) => {
    try {
      // Validate input
      if (!roomCode || typeof roomCode !== 'string' || roomCode.trim().length === 0) {
        socket.emit("error", { message: "Codice stanza non valido" });
        return;
      }
      
      if (!playerName || typeof playerName !== 'string' || playerName.trim().length === 0) {
        socket.emit("error", { message: "Nome giocatore non valido" });
        return;
      }

      const room = rooms.get(roomCode.toUpperCase().trim());
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      room.addPlayer(socket.id, playerName.trim());
      socket.join(roomCode.toUpperCase().trim());

      io.to(roomCode.toUpperCase().trim()).emit("playerJoined", room.getState());
      socket.emit("joinedRoom", {
        playerId: socket.id,
        room: room.getState(),
        hand: room.players.get(socket.id).hand,
      });

    } catch (error) {
      logger.error("Errore nell'accesso alla stanza:", error.message);
      socket.emit("error", { message: "Errore interno nell'accesso alla stanza" });
    }
  });


  socket.on("startMasterVoting", ({ roomCode }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string') {
        socket.emit("error", { message: "Codice stanza non valido" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      const player = room.players.get(socket.id);
      if (!player || !player.isHost) {
        socket.emit("error", { message: "Solo l'host può avviare la votazione" });
        return;
      }

      room.startMasterVoting();
      io.to(roomCode).emit("masterVotingStarted", room.getState());

    } catch (error) {
      logger.error("Errore nell'avvio votazione master:", error.message);
      socket.emit("error", { message: "Errore interno nell'avvio della votazione" });
    }
  });


  socket.on('voteMaster', ({ roomCode, candidateId }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string' || !candidateId) {
        socket.emit("error", { message: "Parametri non validi per la votazione" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      const player = room.players.get(socket.id);
      if (!player || room.gameState !== "voting") {
        socket.emit("error", { message: "Non puoi votare in questo momento" });
        return;
      }

      const candidate = room.players.get(candidateId);
      if (!candidate) {
        socket.emit("error", { message: "Candidato non valido" });
        return;
      }

      const winnerId = room.voteMaster(socket.id, candidateId);
      
      // Invia i voti aggiornati a tutti
      const votes = {};
      room.masterVotes.forEach((votedCandidateId, voterId) => {
        votes[voterId] = votedCandidateId;
      });
      
      io.to(roomCode).emit('masterVoteReceived', { votes, room: room.getState() });
      
      if (winnerId) {
        room.startRound();
        io.to(roomCode).emit('roundStarted', room.getState());
      }

    } catch (error) {
      logger.error("Errore nella votazione master:", error.message);
      socket.emit("error", { message: "Errore interno nella votazione" });
    }
  });


  socket.on("submitCards", ({ roomCode, cardIds }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string' || !Array.isArray(cardIds)) {
        socket.emit("error", { message: "Parametri non validi per l'invio delle carte" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      if (room.gameState !== "playing") {
        socket.emit("error", { message: "Non puoi inviare carte in questo momento" });
        return;
      }

      const player = room.players.get(socket.id);
      if (!player || player.isMaster || player.kicked) {
        socket.emit("error", { message: "Non puoi inviare carte in questo momento" });
        return;
      }

      // Validate card IDs
      for (const cardId of cardIds) {
        if (typeof cardId !== 'number') {
          socket.emit("error", { message: "ID carta non valido" });
          return;
        }
      }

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

    } catch (error) {
      logger.error("Errore nell'invio delle carte:", error.message);
      socket.emit("error", { message: "Errore interno nell'invio delle carte" });
    }
  });


  socket.on("selectWinner", ({ roomCode, winnerId }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string' || !winnerId) {
        socket.emit("error", { message: "Parametri non validi per la selezione del vincitore" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      if (room.gameState !== "judging") {
        socket.emit("error", { message: "Non puoi selezionare un vincitore in questo momento" });
        return;
      }

      const player = room.players.get(socket.id);
      if (!player || !player.isMaster) {
        socket.emit("error", { message: "Solo il master può selezionare il vincitore" });
        return;
      }

      const winner = room.players.get(winnerId);
      if (!winner) {
        socket.emit("error", { message: "Vincitore non valido" });
        return;
      }

      room.selectWinner(winnerId);

      const winnerName = winner.name;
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

    } catch (error) {
      logger.error("Errore nella selezione del vincitore:", error.message);
      socket.emit("error", { message: "Errore interno nella selezione del vincitore" });
    }
  });


  socket.on("forceJudging", ({ roomCode }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string') {
        socket.emit("error", { message: "Codice stanza non valido" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      const player = room.players.get(socket.id);
      if (!player || !player.isMaster) {
        socket.emit("error", { message: "Solo il master può forzare la valutazione" });
        return;
      }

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

    } catch (error) {
      logger.error("Errore nel forcing judging:", error.message);
      socket.emit("error", { message: "Errore interno nel forcing della valutazione" });
    }
  });


  socket.on('voteKick', ({ roomCode, targetId }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string' || !targetId) {
        socket.emit("error", { message: "Parametri non validi per il voto di espulsione" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      const player = room.players.get(socket.id);
      const target = room.players.get(targetId);
      
      if (!player) {
        socket.emit("error", { message: "Giocatore non trovato" });
        return;
      }

      if (!target) {
        socket.emit("error", { message: "Target di espulsione non valido" });
        return;
      }

      if (player.id === targetId) {
        socket.emit("error", { message: "Non puoi votare per espellere te stesso" });
        return;
      }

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

    } catch (error) {
      logger.error("Errore nel voto di espulsione:", error.message);
      socket.emit("error", { message: "Errore interno nel voto di espulsione" });
    }
  });


  socket.on("requestHand", ({ roomCode }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string') {
        socket.emit("error", { message: "Codice stanza non valido" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      const player = room.players.get(socket.id);
      if (!player) {
        socket.emit("error", { message: "Giocatore non trovato" });
        return;
      }

      socket.emit("handUpdate", { hand: player.hand });

    } catch (error) {
      logger.error("Errore nella richiesta mano:", error.message);
      socket.emit("error", { message: "Errore interno nella richiesta della mano" });
    }
  });


  socket.on("leaveRoom", ({ roomCode }) => {
    try {
      if (!roomCode || typeof roomCode !== 'string') {
        socket.emit("error", { message: "Codice stanza non valido" });
        return;
      }

      const room = rooms.get(roomCode);
      if (!room) {
        socket.emit("error", { message: "Stanza non trovata" });
        return;
      }

      room.players.delete(socket.id);
      socket.leave(roomCode);

      // Check if room is empty (no active or disconnected players)
      if (room.players.size === 0 && room.disconnectedPlayers.size === 0) {
        room.cleanupTimeouts();
        rooms.delete(roomCode);
        logger.info(`Room ${roomCode} deleted - no players left`);
      } else {
        io.to(roomCode).emit("playerLeft", room.getState());
      }

    } catch (error) {
      logger.error("Errore nell'uscita dalla stanza:", error.message);
      socket.emit("error", { message: "Errore interno nell'uscita dalla stanza" });
    }
  });



  socket.on("disconnect", () => {
    // Mark socket as disconnected for cleanup tracking
    socket.data.isConnected = false;

    logger.info("User disconnected:", socket.id);

    // Use temporary disconnection instead of immediate removal
    for (const [roomCode, room] of rooms.entries()) {
      if (room.players.has(socket.id)) {
        room.handleDisconnection(socket.id);
        
        // Notify other players that a player disconnected
        io.to(roomCode).emit("playerDisconnected", {
          playerId: socket.id,
          room: room.getState()
        });
        
        break; // Esci dopo aver trovato e processato il giocatore
      } else if (room.isEmpty && room.hostId === socket.id) {
        // For empty rooms (board display), handle disconnection differently
        // Don't auto-delete the room if board disconnects, just mark it as needing reconnection
        logger.info(`Empty room ${roomCode} board disconnected - room stays alive for other players`);
        
        // Don't emit playerDisconnected for empty room host since it's not a player
        // Just let the room exist until a real player joins or it times out naturally
        
        break;
      }
    }
  });

  socket.on("reconnectToRoom", ({ playerName, roomCode, previousPlayerId }) => {
    try {
      // Validate input
      if (!roomCode || typeof roomCode !== 'string' || roomCode.trim().length === 0) {
        socket.emit("reconnectionFailed", { message: "Codice stanza non valido" });
        return;
      }
      
      if (!playerName || typeof playerName !== 'string' || playerName.trim().length === 0) {
        socket.emit("reconnectionFailed", { message: "Nome giocatore non valido" });
        return;
      }

      const room = rooms.get(roomCode.toUpperCase().trim());
      if (!room) {
        socket.emit("reconnectionFailed", { message: "Stanza non trovata. Potrebbe essere stata eliminata." });
        return;
      }

      // Use current socket ID as new player ID, and previousPlayerId as the old one
      const oldPlayerId = previousPlayerId || socket.id;
      const newSocketId = socket.id;

      // Attempt to reconnect the player with new socket ID
      const reconnectionResult = room.reconnectPlayer(oldPlayerId, newSocketId, playerName.trim());
      
      if (!reconnectionResult.success) {
        socket.emit("reconnectionFailed", { message: reconnectionResult.message });
        return;
      }

      // Re-join the socket room
      socket.join(roomCode.toUpperCase().trim());

      // Notify all players that the player reconnected (use new socket ID)
      io.to(roomCode.toUpperCase().trim()).emit("playerReconnected", {
        playerId: newSocketId,
        room: room.getState()
      });

      // Send reconnection success to the reconnecting player (use new socket ID)
      socket.emit("reconnected", {
        playerId: newSocketId,
        room: room.getState(),
        hand: reconnectionResult.hand
      });

      logger.info(`Player ${playerName} reconnected to room ${roomCode} with new socket ID ${newSocketId} (old: ${oldPlayerId})`);

    } catch (error) {
      logger.error("Errore nella riconnessione:", error.message);
      socket.emit("reconnectionFailed", { message: "Errore interno durante la riconnessione" });
    }
  });
});



// ==========================================
// SOCKET.IO - CONFIGURAZIONE PATH
// ==========================================




if (isPkg) {
  // In pkg, servire i file statici dall'eseguibile
  const serveStatic = require('serve-static');
  
  // Serve i file statici
  app.use(serveStatic(clientBuildPath));
  

  // Catchall per SPA
  app.use((req, res, next) => {
    logger.info(`PKG Catchall processing: ${req.method} ${req.url}`);
    
    // === ESCLUSIONE API ROUTES ===
    const isApiRoute = req.url.startsWith('/api');
    
    if (isApiRoute) {
      logger.info(`PKG Skipping API request: ${req.url}`);
      return next();
    }
    
    // === ESCLUSIONE SOCKET.IO ===
    const isSocketRequest = req.url.startsWith('/ws');
    
    if (isSocketRequest) {
      logger.info(`PKG Skipping Socket.IO request: ${req.url}`);
      return next();
    }
    
    // === GESTIONE FILE STATICI ===
    const filePath = path.join(clientBuildPath, req.url);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      logger.info(`PKG Skipping existing file: ${req.url}`);
      return next();
    }
    
    // === SERVIZIO SPA ===
    const indexPath = path.join(clientBuildPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      logger.info(`PKG Serving SPA catchall for: ${req.url}`);
      res.sendFile(indexPath);
    } else {
      logger.error(`PKG Client build not found at: ${indexPath}`);
      res.status(404).send(`
        <h1>PKG Client build not found</h1>
        <p>Please ensure the client is built before packaging</p>
        <p>Looking for: ${indexPath}</p>
        <p>Requested: ${req.url}</p>
        <p>Build path: ${clientBuildPath}</p>
      `);
    }
  });


} else {
  // In sviluppo, usa express.static standard
  app.use(express.static(clientBuildPath));

  // Catchall per SPA - deve essere DOPO tutti i middleware statici
  app.use((req, res, next) => {
    logger.info(`Catchall processing: ${req.method} ${req.url}`);
    
    // === ESCLUSIONE API ROUTES ===
    const isApiRoute = req.url.startsWith('/api');
    
    if (isApiRoute) {
      logger.info(`Skipping API request: ${req.url}`);
      return next();
    }
    
    // === ESCLUSIONE SOCKET.IO ===
    const isSocketRequest = req.url.startsWith('/ws');
    
    if (isSocketRequest) {
      logger.info(`Skipping Socket.IO request: ${req.url}`);
      return next();
    }
    
    // === GESTIONE FILE STATICI ===
    const filePath = path.join(clientBuildPath, req.url);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      logger.info(`Skipping existing file: ${req.url}`);
      return next();
    }
    
    // === SERVIZIO SPA ===
    const indexPath = path.join(clientBuildPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      logger.info(`Serving SPA catchall for: ${req.url}`);
      res.sendFile(indexPath);
    } else {
      logger.error(`Client build not found at: ${indexPath}`);
      res.status(404).send(`
        <h1>Client build not found</h1>
        <p>Please run: <code>npm run build</code> in the client directory</p>
        <p>Looking for: ${indexPath}</p>
        <p>Requested: ${req.url}</p>
        <p>Build path: ${clientBuildPath}</p>
      `);
    }
  });
}


// ==========================================
// START SERVER
// ==========================================



http.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Environment: ${NODE_ENV}`);
  logger.info(`Access the app at: http://localhost:${PORT}`);
});
