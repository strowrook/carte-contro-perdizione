import React, { useState, useEffect, useRef } from 'react';
import { QrCode, Crown } from 'lucide-react';
import io from 'socket.io-client';

// Same utility functions as in App.js
const API_URL = window.location.origin;
const socketPath = '/ws';

const socket = io(API_URL, {
  path: socketPath
});

const QRBoard = () => {
  const [roomCode, setRoomCode] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [gameState, setGameState] = useState('creating');
  const [blackCard, setBlackCard] = useState(null);
  const [players, setPlayers] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  
  // eslint-disable-next-line no-unused-vars
const qrRef = useRef(null);

  // Generate QR code for room with transparent background and white color
  const generateQRCode = (code) => {
    const shareUrl = `${window.location.origin}?room=${code}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&color=ffffff&bgcolor=000000&data=${encodeURIComponent(shareUrl)}`;
    setQrCodeDataUrl(qrUrl);
  };

  // Create empty room automatically when component mounts
  useEffect(() => {
    const createBoardRoom = () => {
      socket.emit('createEmptyRoom');
    };

    if (isConnected) {
      createBoardRoom();
    }
  }, [isConnected]);

  // Socket event listeners
  useEffect(() => {
    socket.on('connect', () => {
      setIsConnected(true);
      setConnectionError('');
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      setConnectionError('Connessione persa - Riconnessione...');
    });

    socket.on('connect_error', () => {
      setConnectionError('Errore di connessione al server');
      setIsConnected(false);
    });

    socket.on('emptyRoomCreated', ({ roomCode, room }) => {
      setRoomCode(roomCode);
      setGameState('waiting');
      setPlayers(room.players || []);
      generateQRCode(roomCode);
    });

    socket.on('playerJoined', (room) => {
      setPlayers(room.players);
    });

    socket.on('playerLeft', (room) => {
      setPlayers(room.players);
    });

    socket.on('roundStarted', (room) => {
      setGameState('playing');
      setBlackCard(room.blackCard);
      setPlayers(room.players);
    });

    socket.on('judgingPhase', ({ blackCard: card, ...room }) => {
      setGameState('playing');
      setBlackCard(card);
      setPlayers(room.players);
    });

    socket.on('winnerSelected', ({ room }) => {
      setGameState('playing');
      setBlackCard(room.blackCard);
      setPlayers(room.players);
    });

    socket.on('error', ({ message }) => {
      setConnectionError(message);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('roomCreated');
      socket.off('playerJoined');
      socket.off('playerLeft');
      socket.off('roundStarted');
      socket.off('judgingPhase');
      socket.off('winnerSelected');
      socket.off('error');
    };
  }, []);

  // Parse black card text with blanks
  const parseBlackCardBlanks = (text) => {
    if (!text) return [];
    
    const parts = text.split('___');
    const elements = [];
    
    parts.forEach((part, index) => {
      elements.push(
        <span key={`text-${index}`}>{part}</span>
      );
      
      if (index < parts.length - 1) {
        elements.push(
          <span
            key={`blank-${index}`}
            className="inline-block mx-2 px-4 py-2 border-4 border-white rounded-lg min-w-32 min-h-12 text-center bg-white/20"
          >
            ____
          </span>
        );
      }
    });
    
    return elements;
  };

  // Render waiting state with landscape layout
  const renderWaitingState = () => {
    const isLandscape = window.innerWidth > window.innerHeight;
    
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-8">
        {!isConnected ? (
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-black mb-4 bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
              CARTE CONTRO LA PERDIZIONE
            </h1>
            <div className="w-16 h-16 border-4 border-blue-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-2xl text-blue-300">Connessione in corso...</p>
            {connectionError && (
              <p className="text-red-400 text-lg">{connectionError}</p>
            )}
          </div>
        ) : isLandscape ? (
          // Landscape layout: QR code left, info right
          <div className="w-full max-w-7xl mx-auto">
            <h1 className="text-5xl font-black mb-8 text-center bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
              CARTE CONTRO LA PERDIZIONE
            </h1>
            
            <div className="grid grid-cols-2 gap-12 items-center h-[calc(100vh-200px)]">
              {/* Left side - QR Code */}
              <div className="flex flex-col items-center justify-center h-full">
                {qrCodeDataUrl && (
                  <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-8 border border-white/20">
                    <img 
                      src={qrCodeDataUrl} 
                      alt="QR Code per entrare" 
                      className="w-96 h-96 mb-6"
                    />
                    <p className="text-white/70 text-xl text-center">
                      Scansiona per entrare nella stanza
                    </p>
                  </div>
                )}
              </div>
              
              {/* Right side - Room info */}
              <div className="flex flex-col justify-center h-full">
                <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-8 border border-white/20">
                  <h2 className="text-4xl font-bold mb-8 text-center">Stanza del Tabellone</h2>
                  
                  <div className="text-center mb-8">
                    <div className="text-5xl font-mono bg-white/20 px-8 py-4 rounded-2xl inline-block mb-4">
                      {roomCode}
                    </div>
                    <p className="text-2xl text-white/70">
                      Giocatori connessi: {players.length}
                    </p>
                  </div>

                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {players.map((player, index) => (
                      <div
                        key={player.id}
                        className="p-4 bg-white/5 rounded-xl flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          {player.isMaster && <Crown className="w-5 h-5 text-yellow-400" />}
                          <span className="text-xl font-medium">{player.name}</span>
                        </div>
                        <span className="text-lg bg-white/20 px-3 py-1 rounded-lg">{player.score}</span>
                      </div>
                    ))}
                    {players.length === 0 && (
                      <div className="text-center py-8">
                        <p className="text-white/50 text-xl">
                          In attesa di giocatori...
                        </p>
                        <p className="text-white/30 text-lg mt-2">
                          Il primo giocatore diventerà automaticamente l'host
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Portrait layout: centered single column
          <div className="text-center space-y-8 max-w-2xl w-full">
            <h1 className="text-4xl font-black mb-4 bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
              CARTE CONTRO LA PERDIZIONE
            </h1>
            
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 border border-white/20">
              <h2 className="text-3xl font-bold mb-6">Stanza del Tabellone</h2>
              
              {qrCodeDataUrl && (
                <div className="mb-8">
                  <img 
                    src={qrCodeDataUrl} 
                    alt="QR Code per entrare" 
                    className="w-64 h-64 mx-auto mb-4 rounded-2xl"
                  />
                  <p className="text-white/70 text-lg">
                    Scansiona per entrare nella stanza
                  </p>
                </div>
              )}
              
              <div className="flex items-center justify-center gap-4 mb-6">
                <div className="text-3xl font-mono bg-white/20 px-6 py-3 rounded-lg">
                  {roomCode}
                </div>
              </div>

              <div className="text-center">
                <p className="text-xl text-white/70 mb-4">
                  Giocatori connessi: {players.length}
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {players.map((player, index) => (
                    <div
                      key={player.id}
                      className="p-3 bg-white/5 rounded-lg flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        {player.isMaster && <Crown className="w-4 h-4 text-yellow-400" />}
                        <span className="text-lg">{player.name}</span>
                      </div>
                      <span className="text-sm bg-white/20 px-2 py-1 rounded">{player.score}</span>
                    </div>
                  ))}
                  {players.length === 0 && (
                    <p className="text-white/50 text-lg py-4">
                      In attesa di giocatori...
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Render game state with black card and landscape layout
  const renderGameState = () => {
    const isLandscape = window.innerWidth > window.innerHeight;
    
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-8">
        {isLandscape ? (
          // Landscape layout: Black card center, players info right
          <div className="w-full max-w-7xl mx-auto">
            <h1 className="text-5xl font-black mb-8 text-center bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
              CARTE CONTRO LA PERDIZIONE
            </h1>
            
            {blackCard ? (
              <div className="grid grid-cols-3 gap-8 items-start h-[calc(100vh-200px)]">
                {/* Left side - QR Code */}
                <div className="flex flex-col items-center justify-center">
                  {qrCodeDataUrl && (
                    <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/20">
                      <img 
                        src={qrCodeDataUrl} 
                        alt="QR Code per entrare" 
                        className="w-64 h-64 mb-4"
                      />
                      <p className="text-white/70 text-lg text-center">
                        Scansiona per entrare
                      </p>
                      <div className="text-2xl font-mono bg-white/20 px-4 py-2 rounded-lg mt-2">
                        {roomCode}
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Center - Black Card */}
                <div className="flex items-center justify-center">
                  <div className="bg-black rounded-3xl p-12 shadow-2xl border-4 border-white max-w-2xl">
                    <p className="text-4xl font-bold leading-relaxed text-center text-white" style={{fontFamily: 'Arial Black, sans-serif'}}>
                      {parseBlackCardBlanks(blackCard.text)}
                    </p>
                  </div>
                </div>
                
                {/* Right side - Players info */}
                <div className="flex flex-col justify-center">
                  <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/20">
                    <h3 className="text-2xl font-bold mb-6 text-center">Giocatori Attivi</h3>
                    
                    <div className="space-y-3 max-h-80 overflow-y-auto">
                      {players.map((player, index) => (
                        <div
                          key={player.id}
                          className="p-3 bg-white/5 rounded-xl flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            {player.isMaster && <Crown className="w-5 h-5 text-yellow-400" />}
                            <span className="text-lg font-medium">{player.name}</span>
                          </div>
                          <span className="text-lg bg-white/20 px-3 py-1 rounded-lg">{player.score}</span>
                        </div>
                      ))}
                    </div>
                    
                    <div className="mt-6 pt-4 border-t border-white/20 text-center">
                      <p className="text-white/70 text-lg">
                        Carta: {blackCard.buchi} {blackCard.buchi === 1 ? 'buco' : 'buchi'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-[calc(100vh-200px)]">
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-2xl text-white/70">In attesa della carta...</p>
                </div>
              </div>
            )}
          </div>
        ) : (
          // Portrait layout: centered
          <div className="text-center space-y-8 max-w-4xl w-full">
            <h1 className="text-4xl font-black mb-8 bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
              CARTE CONTRO LA PERDIZIONE
            </h1>
            
            {blackCard ? (
              <div className="space-y-8">
                <div className="bg-black rounded-2xl p-8 shadow-2xl border-4 border-white">
                  <p className="text-2xl font-bold leading-relaxed text-center text-white" style={{fontFamily: 'Arial Black, sans-serif'}}>
                    {parseBlackCardBlanks(blackCard.text)}
                  </p>
                </div>
                
                <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20">
                  <p className="text-lg text-white/70 mb-4">
                    Giocatori: {players.length} | Carta: {blackCard.buchi} {blackCard.buchi === 1 ? 'buco' : 'buchi'}
                  </p>
                  
                  <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto">
                    {players.map((player, index) => (
                      <div
                        key={player.id}
                        className="p-3 bg-white/5 rounded-lg flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          {player.isMaster && <Crown className="w-4 h-4 text-yellow-400" />}
                          <span className="text-base">{player.name}</span>
                        </div>
                        <span className="text-sm bg-white/20 px-2 py-1 rounded">{player.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-2xl text-white/70">In attesa della carta...</p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="relative">
      {gameState === 'creating' || gameState === 'waiting' || !isConnected ? (
        renderWaitingState()
      ) : (
        renderGameState()
      )}
      
      {/* Connection status indicator */}
      <div className="fixed bottom-4 left-4 z-50">
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg backdrop-blur-sm ${
          isConnected ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'
        }`}>
          <div className={`w-2 h-2 rounded-full ${
            isConnected ? 'bg-green-400' : 'bg-red-400'
          }`}></div>
          <span className="text-sm font-medium">
            {isConnected ? 'Connesso' : 'Disconnesso'}
          </span>
        </div>
      </div>
      
      {/* Room code in corner for reference */}
      {roomCode && (
        <div className="fixed top-4 right-4 z-50">
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-lg px-4 py-2">
            <QrCode className="w-4 h-4" />
            <span className="font-mono font-bold">{roomCode}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default QRBoard;
