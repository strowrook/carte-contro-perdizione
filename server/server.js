const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http, {
	cors: {
		origin: "*",
		methods: ["GET", "POST"],
	},
});
const path = require("path");

// Database delle carte
const CARTE_NERE = [
	{ id: 1, text: "___: approvato dalle mamme, testato sui bambini.", buchi: 1 },
	{ id: 2, text: "Cosa mi porta sempre fortuna?", buchi: 1 },
	{
		id: 3,
		text: "Un romantico a lume di candela sarebbe incompleto senza ___.",
		buchi: 1,
	},
	{ id: 4, text: "Qual è il mio superpotere segreto?", buchi: 1 },
	{ id: 5, text: "___ + ___ = ___", buchi: 3 },
	{
		id: 6,
		text: "Nel nuovo film della Disney, Hannah Montana affronta ___ per la prima volta.",
		buchi: 1,
	},
	{ id: 7, text: "La guerra! A cosa serve?", buchi: 1 },
	{ id: 8, text: "___ è una trappola!", buchi: 1 },
	{ id: 9, text: "Che cosa sta rovinando il mio matrimonio?", buchi: 1 },
	{ id: 10, text: "Cosa uso per impressionare le ragazze?", buchi: 1 },
	{
		id: 11,
		text: "___ è il modo migliore per iniziare la giornata.",
		buchi: 1,
	},
	{ id: 12, text: "La prossima frontiera della medicina: ___", buchi: 1 },
	{ id: 13, text: "In arresti per ___, ancora una volta...", buchi: 1 },
	{ id: 14, text: "___ e ___ fanno una coppia perfetta.", buchi: 2 },
	{
		id: 15,
		text: "Quando sarò miliardario, erigerò una statua per commemorare ___.",
		buchi: 1,
	},
];

const CARTE_BIANCHE = [
	"Urlare e scappare via",
	"La pubertà",
	"Un avocado maturo al punto giusto",
	"I brividi",
	"Un puledro in una manica",
	"Leccare le cose per dichiararle tue",
	"Il patriarcato",
	"Gandalf",
	"La mia collezione di vibratori high-tech giapponesi",
	"Un gesto romantico da poco",
	"Scientology",
	"Un sacco di conigli",
	"Un feto",
	"Essere in fiamme",
	"Gli Illuminati",
	"Un fallo enorme",
	"La polizia",
	"Pacman che ingurgita compulsivamente pillole",
	"Christopher Walken",
	"Kamikaze",
	"Un meme",
	"Justin Bieber",
	"Il capitalismo",
	"Fare la cosa giusta",
	"Batman",
	"La dittatura",
	"Uccidere i nazisti col fuoco",
	"Il mio demone interiore",
	"Nicolas Cage",
	"Fare sesso con un fantasma",
	"Una vita di tristezza",
	"La morte",
	"Auschwitz",
	"Dare il cinque a milioni di angeli",
	"Dio",
	"Satana",
	"Donne nei ruoli decisionali",
	"La dimensione terza e mezza",
	"Un attacco di cuore",
	"Vendere armi ai bambini",
	"Il terrorismo",
	"Un'erezione duratura",
	"L'olocausto",
	"Putin che cavalca a petto nudo",
	"Tom Cruise",
	"Montare un cavallo verso il tramonto",
	"Gli uomini",
	"La mia anima",
	"Il cancro",
	"Papà",
	"La masturbazione",
	"Il mio pene",
	"Passare gas e fingere niente",
	"Gli alieni",
	"Un giro in pony",
	"Eroina",
	"Cocaina",
	"La marijuana",
	"Gli zombie",
	"I vampiri",
];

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

	socket.on("voteMaster", ({ roomCode, candidateId }) => {
		const room = rooms.get(roomCode);
		if (!room) return;

		const winnerId = room.voteMaster(socket.id, candidateId);

		io.to(roomCode).emit("masterVoteReceived", room.getState());

		if (winnerId) {
			room.startRound();
			io.to(roomCode).emit("roundStarted", room.getState());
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

	socket.on("voteKick", ({ roomCode, targetId }) => {
		const room = rooms.get(roomCode);
		if (!room) return;

		const kicked = room.voteKick(socket.id, targetId);

		if (kicked) {
			io.to(roomCode).emit("playerKicked", {
				targetId,
				room: room.getState(),
			});
		} else {
			io.to(roomCode).emit("kickVoteReceived", room.getState());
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

// Serve static files from React app
app.use(express.static(path.join(__dirname, "client/build")));

// NON serve la route catchall in sviluppo!
// La commentimo per ora
// // The "catchall" handler: for any request that doesn't match one above
// app.get('/*', (req, res) => {
//   res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
// });

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
	console.log(`Server running on port ${PORT}`);
});
