import React, { useState, useEffect, useRef } from 'react';
import { Users, Crown, LogOut, X, Maximize, Copy, Check, QrCode } from 'lucide-react';
import io from 'socket.io-client';

const socket = io('http://localhost:3000');

const CarteControLaPerdizione = () => {
  const [gameState, setGameState] = useState('menu');
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [players, setPlayers] = useState([]);
  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [blackCard, setBlackCard] = useState(null);
  const [whiteCards, setWhiteCards] = useState([]);
  const [selectedCards, setSelectedCards] = useState([]);
  const [stagedCard, setStagedCard] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPlayers, setShowPlayers] = useState(false);
  const [showCopied, setShowCopied] = useState(false);
  const [currentRoom, setCurrentRoom] = useState(null);
  const [joinMode, setJoinMode] = useState(false);

  useEffect(() => {
    // Check if URL has room code
    const urlParams = new URLSearchParams(window.location.search);
    const urlRoomCode = urlParams.get('room');
    if (urlRoomCode) {
      setRoomCode(urlRoomCode.toUpperCase());
      setJoinMode(true);
    }

    // Socket event listeners
    socket.on('roomCreated', ({ roomCode, playerId, room }) => {
      setRoomCode(roomCode);
      setCurrentPlayerId(playerId);
      setPlayers(room.players);
      setCurrentRoom(room);
      setGameState('lobby');
      // Update URL
      window.history.pushState({}, '', `?room=${roomCode}`);
    });

    socket.on('joinedRoom', ({ playerId, room, hand }) => {
      setCurrentPlayerId(playerId);
      setPlayers(room.players);
      setWhiteCards(hand || []);
      setCurrentRoom(room);
      setGameState('lobby');
    });

    socket.on('playerJoined', (room) => {
      setPlayers(room.players);
      setCurrentRoom(room);
    });

    socket.on('masterVotingStarted', (room) => {
      setGameState('voting');
      setCurrentRoom(room);
    });

    socket.on('masterVoteReceived', (room) => {
      setCurrentRoom(room);
    });

    socket.on('roundStarted', (room) => {
      setGameState('playing');
      setBlackCard(room.blackCard);
      setPlayers(room.players);
      setSelectedCards([]);
      setStagedCard(null);
      setSubmissions([]);
      setCurrentRoom(room);
      
      socket.emit('requestHand', { roomCode: room.code });
    });

    socket.on('handUpdate', ({ hand }) => {
      setWhiteCards(hand || []);
    });

    socket.on('cardsSubmitted', (room) => {
      setCurrentRoom(room);
    });

    socket.on('judgingPhase', ({ submissions: subs, ...room }) => {
      setGameState('judging');
      setSubmissions(subs);
      setPlayers(room.players);
      setCurrentRoom(room);
    });

    socket.on('winnerSelected', ({ winnerId, winnerName, room }) => {
      setPlayers(room.players);
      setCurrentRoom(room);
      alert(`🎉 ${winnerName} ha vinto questo round!`);
    });

    socket.on('playerKicked', ({ targetId, room }) => {
      setPlayers(room.players);
      setCurrentRoom(room);
      if (targetId === currentPlayerId) {
        alert('Sei stato espulso dalla stanza');
        leaveRoom();
      }
    });

    socket.on('playerLeft', (room) => {
      setPlayers(room.players);
      setCurrentRoom(room);
    });

    socket.on('error', ({ message }) => {
      alert(message);
    });

    return () => {
      socket.off('roomCreated');
      socket.off('joinedRoom');
      socket.off('playerJoined');
      socket.off('masterVotingStarted');
      socket.off('masterVoteReceived');
      socket.off('roundStarted');
      socket.off('handUpdate');
      socket.off('cardsSubmitted');
      socket.off('judgingPhase');
      socket.off('winnerSelected');
      socket.off('playerKicked');
      socket.off('playerLeft');
      socket.off('error');
    };
  }, [currentPlayerId, roomCode]);

  const createRoom = () => {
    if (!playerName.trim()) return;
    socket.emit('createRoom', { playerName });
  };

  const joinRoom = () => {
    if (!playerName.trim() || !roomCode.trim()) return;
    socket.emit('joinRoom', { roomCode: roomCode.toUpperCase(), playerName });
  };

  const startMasterVoting = () => {
    socket.emit('startMasterVoting', { roomCode });
  };

  const voteForMaster = (playerId) => {
    socket.emit('voteMaster', { roomCode, candidateId: playerId });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleCardClick = (card) => {
    if (selectedCards.some(c => c.id === card.id)) return;
    setStagedCard(card);
  };

  const confirmCardSelection = () => {
    if (!stagedCard || !blackCard) return;
    
    if (selectedCards.length < blackCard.buchi) {
      setSelectedCards([...selectedCards, stagedCard]);
      setStagedCard(null);
    }
  };

  const submitCards = () => {
    if (selectedCards.length !== blackCard.buchi) return;
    
    const cardIds = selectedCards.map(c => c.id);
    socket.emit('submitCards', { roomCode, cardIds });
  };

  const selectWinner = (submission) => {
    socket.emit('selectWinner', { roomCode, winnerId: submission.playerId });
  };

  const forceJudging = () => {
    socket.emit('forceJudging', { roomCode });
  };

  const copyRoomCode = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    navigator.clipboard.writeText(shareUrl);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);
  };

  const voteToRemove = (playerId) => {
    if (window.confirm('Vuoi votare per espellere questo giocatore?')) {
      socket.emit('voteKick', { roomCode, targetId: playerId });
    }
  };

  const leaveRoom = () => {
    socket.emit('leaveRoom', { roomCode });
    setGameState('menu');
    setPlayers([]);
    setCurrentPlayerId(null);
    setRoomCode('');
    setWhiteCards([]);
    setSelectedCards([]);
    window.history.pushState({}, '', window.location.pathname);
  };

  const getCurrentPlayer = () => {
    return players.find(p => p.id === currentPlayerId);
  };

  const isMaster = () => {
    const player = getCurrentPlayer();
    return player?.isMaster || false;
  };

  return (
    <div className="min-h-screen bg-black text-white p-4 relative overflow-hidden">
      {/* Fullscreen button */}
      <button
        onClick={toggleFullscreen}
        className="fixed top-4 right-4 z-50 p-3 bg-white/10 hover:bg-white/20 rounded-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
      >
        <Maximize className="w-5 h-5" />
      </button>

      {/* Player name and Players button */}
      {gameState !== 'menu' && getCurrentPlayer() && (
        <div className="fixed top-4 right-20 z-50 flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-lg px-4 py-3">
            {isMaster() && <Crown className="w-5 h-5 text-yellow-400" />}
            <span className="font-bold">{getCurrentPlayer()?.name}</span>
          </div>
          <button
            onClick={() => setShowPlayers(!showPlayers)}
            className="p-3 bg-white/10 hover:bg-white/20 rounded-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
          >
            <Users className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Players panel */}
      {showPlayers && (
        <div className="fixed right-4 top-20 z-40 bg-gray-900/95 backdrop-blur-xl rounded-2xl p-6 max-w-xs w-full border border-white/20 shadow-2xl">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Users className="w-5 h-5" />
            Giocatori
          </h3>
          <div className="space-y-2">
            {players.map(player => (
              <div
                key={player.id}
                className={`p-3 rounded-lg flex items-center justify-between ${
                  player.id === currentPlayerId ? 'bg-red-600/50 border-2 border-red-400' : 'bg-white/5'
                } ${player.kicked ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center gap-2">
                  {player.isMaster && <Crown className="w-4 h-4 text-yellow-400" />}
                  <span className="font-medium">{player.name}</span>
                  {player.kicked && <span className="text-xs text-red-400">(Espulso)</span>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="bg-white/20 px-2 py-1 rounded text-sm">{player.score}</span>
                  {player.id !== currentPlayerId && !player.kicked && (
                    <button
                      onClick={() => voteToRemove(player.id)}
                      className="p-1 hover:bg-red-600/50 rounded transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  {player.id === currentPlayerId && (
                    <button
                      onClick={leaveRoom}
                      className="p-1 hover:bg-red-600/50 rounded transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Menu */}
        {gameState === 'menu' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center space-y-8">
              <h1 className="text-7xl font-black mb-4 bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
                CARTE CONTRO<br/>LA PERDIZIONE
              </h1>
              <p className="text-xl text-white/70 mb-8">Un gioco orribilmente divertente</p>
              
              <div className="space-y-4 max-w-md mx-auto">
                <input
                  type="text"
                  placeholder="Il tuo nome"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full px-6 py-4 bg-white/10 backdrop-blur-sm rounded-xl border-2 border-white/20 focus:border-red-500 outline-none transition-all text-lg"
                />
                
                {joinMode ? (
                  <>
                    <div className="text-white/70 mb-2">
                      Stanza: <span className="font-mono font-bold text-white">{roomCode}</span>
                    </div>
                    <button
                      onClick={joinRoom}
                      disabled={!playerName.trim()}
                      className="w-full px-8 py-4 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 rounded-xl font-bold text-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl"
                    >
                      Entra nella Stanza
                    </button>
                    <button
                      onClick={() => {
                        setJoinMode(false);
                        setRoomCode('');
                        window.history.pushState({}, '', window.location.pathname);
                      }}
                      className="w-full px-8 py-4 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-lg transition-all duration-300"
                    >
                      Crea Nuova Stanza
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={createRoom}
                      disabled={!playerName.trim()}
                      className="w-full px-8 py-4 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 rounded-xl font-bold text-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl"
                    >
                      Crea Stanza
                    </button>
                    
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Codice stanza"
                        value={roomCode}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        className="flex-1 px-6 py-4 bg-white/10 backdrop-blur-sm rounded-xl border-2 border-white/20 focus:border-purple-500 outline-none transition-all text-lg"
                      />
                      <button
                        onClick={joinRoom}
                        disabled={!playerName.trim() || !roomCode.trim()}
                        className="px-8 py-4 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 rounded-xl font-bold transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl"
                      >
                        Entra
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Lobby */}
        {gameState === 'lobby' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center space-y-8 max-w-2xl w-full">
              <h2 className="text-5xl font-black mb-8">Sala d'Attesa</h2>
              
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 border border-white/20">
                <div className="flex items-center justify-center gap-4 mb-6">
                  <div className="text-4xl font-mono bg-white/20 px-6 py-3 rounded-lg">
                    {roomCode}
                  </div>
                  <button
                    onClick={copyRoomCode}
                    className="p-3 bg-white/10 hover:bg-white/20 rounded-lg transition-all hover:scale-110"
                  >
                    {showCopied ? <Check className="w-6 h-6 text-green-400" /> : <Copy className="w-6 h-6" />}
                  </button>
                </div>

                <div className="space-y-3 mb-8">
                  {players.map((player, index) => (
                    <div
                      key={player.id}
                      className="p-4 bg-white/5 rounded-lg"
                    >
                      <span className="text-xl">{player.name}</span>
                    </div>
                  ))}
                </div>

                {players.length >= 3 && (
                  <button
                    onClick={startMasterVoting}
                    className="w-full px-8 py-4 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-xl font-bold text-lg transition-all duration-300 hover:scale-105 shadow-xl"
                  >
                    Inizia Votazione Master
                  </button>
                )}
                {players.length < 3 && (
                  <p className="text-white/60">Aspettando altri giocatori... (minimo 3)</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Master Voting */}
        {gameState === 'voting' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center space-y-8 max-w-2xl w-full">
              <h2 className="text-5xl font-black mb-8 flex items-center justify-center gap-4">
                <Crown className="w-12 h-12 text-yellow-400" />
                Vota il Master
              </h2>
              
              <div className="grid grid-cols-2 gap-4">
                {players.map((player) => (
                  <button
                    key={player.id}
                    onClick={() => voteForMaster(player.id)}
                    className="p-6 rounded-xl font-bold text-xl transition-all duration-300 hover:scale-105 bg-white/10 hover:bg-white/20"
                  >
                    {player.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Playing */}
        {gameState === 'playing' && (
          <div className="min-h-screen py-8">
            {/* Black Card */}
            <div className="mb-8 flex justify-center">
              <div className="bg-black border-4 border-white rounded-xl p-6 w-80 h-56 shadow-2xl transform hover:scale-105 transition-transform duration-300">
                <p className="text-2xl font-bold leading-relaxed text-left" style={{fontFamily: 'Arial Black, sans-serif'}}>
                  {blackCard?.text}
                </p>
              </div>
            </div>

            {/* Force judging button for master */}
            {isMaster() && (
              <div className="text-center mb-6">
                <button
                  onClick={forceJudging}
                  className="px-6 py-3 bg-orange-600 hover:bg-orange-700 rounded-lg font-bold transition-colors"
                >
                  Forza Valutazione
                </button>
              </div>
            )}

            {/* Selected Cards Display */}
            {selectedCards.length > 0 && !isMaster() && (
              <div className="mb-6">
                <h3 className="text-xl font-bold mb-3 text-center">Carte Selezionate:</h3>
                <div className="flex justify-center gap-3 flex-wrap">
                  {selectedCards.map((card, index) => (
                    <div
                      key={index}
                      className="bg-white text-black rounded-xl p-4 shadow-xl w-48 h-32 flex items-start"
                    >
                      <p className="font-bold text-left text-base leading-tight" style={{fontFamily: 'Arial, sans-serif'}}>
                        {card.text}
                      </p>
                    </div>
                  ))}
                </div>
                {selectedCards.length === blackCard?.buchi && (
                  <div className="text-center mt-4">
                    <button
                      onClick={submitCards}
                      className="px-8 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-xl font-bold transition-all duration-300 hover:scale-105 shadow-xl"
                    >
                      Conferma Selezione
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Staged card and confirm button */}
            {stagedCard && !isMaster() && selectedCards.length < blackCard?.buchi && (
              <div className="mb-6 flex flex-col items-center gap-3">
                <div className="bg-yellow-400 text-black rounded-xl p-4 shadow-xl w-48 h-32 flex items-start ring-4 ring-yellow-300">
                  <p className="font-bold text-left text-base leading-tight" style={{fontFamily: 'Arial, sans-serif'}}>
                    {stagedCard.text}
                  </p>
                </div>
                <button
                  onClick={confirmCardSelection}
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-bold transition-colors"
                >
                  Conferma Carta
                </button>
              </div>
            )}

            {/* White Cards Hand */}
            {!isMaster() && whiteCards.length > 0 && (
              <div className="px-4">
                <h3 className="text-2xl font-bold mb-4 text-center">Le tue carte:</h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {whiteCards.map((card) => (
                    <button
                      key={card.id}
                      onClick={() => handleCardClick(card)}
                      disabled={selectedCards.some(c => c.id === card.id)}
                      className={`w-full bg-white text-black rounded-xl p-4 shadow-xl transition-all duration-300 h-44 ${
                        stagedCard?.id === card.id
                          ? 'ring-4 ring-yellow-400 scale-105'
                          : 'hover:scale-105 hover:shadow-2xl'
                      } ${
                        selectedCards.some(c => c.id === card.id)
                          ? 'opacity-30 cursor-not-allowed'
                          : 'hover:bg-gray-100 cursor-pointer'
                      }`}
                    >
                      <p className="text-base font-bold text-left leading-tight" style={{fontFamily: 'Arial, sans-serif'}}>
                        {card.text}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Master waiting */}
            {isMaster() && (
              <div className="text-center space-y-6">
                <p className="text-2xl animate-pulse">Aspettando che gli altri giocatori selezionino le carte...</p>
                <p className="text-lg text-white/70">
                  {currentRoom?.submissionsCount || 0} / {players.filter(p => !p.isMaster && !p.kicked).length} giocatori hanno inviato
                </p>
              </div>
            )}
          </div>
        )}

        {/* Judging */}
        {gameState === 'judging' && isMaster() && (
          <div className="min-h-screen py-8">
            <div className="mb-8 flex justify-center">
              <div className="bg-black border-4 border-white rounded-xl p-6 w-80 h-56 shadow-2xl">
                <p className="text-2xl font-bold leading-relaxed text-left" style={{fontFamily: 'Arial Black, sans-serif'}}>
                  {blackCard?.text}
                </p>
              </div>
            </div>

            <h3 className="text-3xl font-bold mb-6 text-center flex items-center justify-center gap-3">
              <Crown className="w-8 h-8 text-yellow-400" />
              Scegli la combinazione vincente
            </h3>

            <div className="grid md:grid-cols-2 gap-6 px-4">
              {submissions.map((submission, index) => (
                <button
                  key={index}
                  onClick={() => selectWinner(submission)}
                  className="bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-2xl p-6 transition-all duration-300 hover:scale-105 border-2 border-white/20 hover:border-yellow-400"
                >
                  <div className="space-y-3">
                    {submission.cards.map((card, i) => (
                      <div key={i} className="bg-white text-black rounded-xl p-4 shadow-lg h-32 flex items-start">
                        <p className="font-bold text-left text-base leading-tight" style={{fontFamily: 'Arial, sans-serif'}}>
                          {card.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {gameState === 'judging' && !isMaster() && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <h2 className="text-4xl font-bold mb-4">Il Master sta scegliendo...</h2>
              <p className="text-xl text-white/70 animate-pulse">Aspetta il verdetto</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CarteControLaPerdizione;