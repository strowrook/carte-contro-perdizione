
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Users, Crown, LogOut, X, Maximize, Copy, Check, QrCode, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import io from 'socket.io-client';

// Cookie utility functions
const COOKIE_NAME = 'carte_contro_perdizione_session';
const COOKIE_MAX_AGE = 24 * 60 * 60; // 24 hours in seconds

// Set cookie with options
const setCookie = (name, value, maxAge = COOKIE_MAX_AGE) => {
  const expires = new Date();
  expires.setTime(expires.getTime() + (maxAge * 1000));
  
  const cookieString = `${name}=${encodeURIComponent(value)};expires=${expires.toUTCString()};path=/;SameSite=Lax`;
  document.cookie = cookieString;
};

// Get cookie value
const getCookie = (name) => {
  const nameEQ = name + "=";
  const cookies = document.cookie.split(';');
  for(let i = 0; i < cookies.length; i++) {
    let cookie = cookies[i];
    while (cookie.charAt(0) === ' ') cookie = cookie.substring(1, cookie.length);
    if (cookie.indexOf(nameEQ) === 0) {
      return decodeURIComponent(cookie.substring(nameEQ.length, cookie.length));
    }
  }
  return null;
};

// Delete cookie
const deleteCookie = (name) => {
  document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:01 GMT;path=/;`;
};

// Save session state to cookie
const saveSessionState = (gameState, playerName, roomCode, currentPlayerId, currentRoom) => {
  try {
    const sessionData = {
      gameState,
      playerName,
      roomCode,
      currentPlayerId,
      currentRoom: currentRoom ? {
        code: currentRoom.code,
        gameState: currentRoom.gameState,
        blackCard: currentRoom.blackCard,
        submissionsCount: currentRoom.submissionsCount
      } : null,
      timestamp: Date.now()
    };
    setCookie(COOKIE_NAME, JSON.stringify(sessionData));
  } catch (error) {
    console.error('Error saving session state:', error);
  }
};

// Clear session state from cookie
const clearSessionState = () => {
  deleteCookie(COOKIE_NAME);
};

// Get saved session state
const getSavedSessionState = () => {
  try {
    const saved = getCookie(COOKIE_NAME);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.error('Error parsing saved session:', error);
  }
  return null;
};



// Rileva se siamo in localhost per usare sempre localhost:3000
const isDevelopment = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

// In produzione usa l'URL corrente, in sviluppo usa localhost
const API_URL = isDevelopment 
  ? 'http://localhost:3000' 
  : window.location.origin;

// Socket path diretto
const socketPath = '/ws';

const socket = io(API_URL, {
  path: socketPath
});

const CarteControLaPerdizione = () => {
  const [gameState, setGameState] = useState('menu');
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [players, setPlayers] = useState([]);
  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [blackCard, setBlackCard] = useState(null);
  const [whiteCards, setWhiteCards] = useState([]);
  const [selectedCards, setSelectedCards] = useState([]);

  const [submissions, setSubmissions] = useState([]);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [filledBlanks, setFilledBlanks] = useState([]);


  const [/* isFullscreen */, setIsFullscreen] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [showPlayers, setShowPlayers] = useState(false);
  const [showCopied, setShowCopied] = useState(false);
  const [currentRoom, setCurrentRoom] = useState(null);
  const [joinMode, setJoinMode] = useState(false);
  const [masterVotes, setMasterVotes] = useState({});
  const [kickVotes, setKickVotes] = useState({});
  const [winnerMessage, setWinnerMessage] = useState('');
  const [showWinnerMessage, setShowWinnerMessage] = useState(false);
  const [currentWinner, setCurrentWinner] = useState(null);
  const [isLandscape, setIsLandscape] = useState(true);
  const [isAttemptingReconnect, setIsAttemptingReconnect] = useState(false);
  const [reconnectAttempted, setReconnectAttempted] = useState(false);
  const qrRef = useRef(null);
  
  // New states for slideshow and modal
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [showWinnerModal, setShowWinnerModal] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [isSelectionConfirmed, setIsSelectionConfirmed] = useState(false);

  // Detect demo mode
  const isDemoMode = window.location.pathname === '/demo-master' || window.location.pathname === '/demo-player';
  const isDemoMaster = window.location.pathname === '/demo-master';

  // Handle app state changes (background/foreground) to preserve connection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // App went to background - mark session state to try reconnection when returning
        if (gameState !== 'menu' && playerName && roomCode && currentPlayerId) {
          setIsAttemptingReconnect(true);
        }
      } else {
        // App came to foreground - ensure reconnection attempt
        if (reconnectAttempted === false && isAttemptingReconnect === false) {
          setIsAttemptingReconnect(true);
        }
      }
    };

    const handlePageHide = () => {
      if (gameState !== 'menu' && playerName && roomCode && currentPlayerId) {
        saveSessionState(gameState, playerName, roomCode, currentPlayerId, currentRoom);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('pagehide', handlePageHide);
    };
  }, [gameState, playerName, roomCode, currentPlayerId, currentRoom, reconnectAttempted, isAttemptingReconnect]);

  // Funzione per chiudere il messaggio di vittoria
  const closeWinnerMessage = useCallback(() => {
    setShowWinnerMessage(false);
  }, []);

  // Auto-close del messaggio di vittoria dopo 5 secondi
  useEffect(() => {
    if (showWinnerMessage) {
      const timer = setTimeout(() => {
        setShowWinnerMessage(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [showWinnerMessage]);

  // Auto-reconnect on component mount
  useEffect(() => {
    if (reconnectAttempted) return;

    if (isDemoMode) {
      // Initialize demo state
      const demoPlayers = [
        { id: 'demo-player-1', name: 'Giocatore 1', score: 5, isMaster: isDemoMaster ? true : false, isHost: false, kicked: false },
        { id: 'demo-player-2', name: 'Giocatore 2', score: 3, isMaster: false, isHost: false, kicked: false },
        { id: 'demo-player-3', name: 'Giocatore 3', score: 7, isMaster: false, isHost: false, kicked: false }
      ];

      const demoBlackCard = {
        id: 'demo-black-1',
        text: 'Quando sei ubriaco, ___ diventa improvvisamente molto più interessante.',
        buchi: 1
      };

      const demoWhiteCards = [
        { id: 'demo-white-1', text: 'Fare sesso con un animale morto.' },
        { id: 'demo-white-2', text: 'Il mio pene.' },
        { id: 'demo-white-3', text: 'Un bambino che piange.' },
        { id: 'demo-white-4', text: 'La mia vagina.' },
        { id: 'demo-white-5', text: 'Un orgasmo vaginale.' },
        { id: 'demo-white-6', text: 'Un orgasmo anale.' },
        { id: 'demo-white-7', text: 'Un orgasmo clitorideo.' },
        { id: 'demo-white-8', text: 'Un orgasmo prostatico.' }
      ];

      setGameState('playing');
      setPlayers(demoPlayers);
      setCurrentPlayerId(isDemoMaster ? 'demo-player-1' : 'demo-player-2');
      setPlayerName(isDemoMaster ? 'Giocatore 1' : 'Giocatore 2');
      setRoomCode('DEMO');
      setBlackCard(demoBlackCard);
      setWhiteCards(demoWhiteCards);
      setFilledBlanks([{ filled: false, card: null }]);
      setCurrentRoom({
        code: 'DEMO',
        gameState: 'playing',
        blackCard: demoBlackCard,
        submissionsCount: 0
      });
      return;
    }

    const savedSession = getSavedSessionState();
    if (savedSession && savedSession.gameState !== 'menu' && savedSession.roomCode && savedSession.playerName) {
      setIsAttemptingReconnect(true);
      setPlayerName(savedSession.playerName);
      setRoomCode(savedSession.roomCode);

      // Attempt to reconnect
      setTimeout(() => {
        socket.emit('reconnectToRoom', {
          playerName: savedSession.playerName,
          roomCode: savedSession.roomCode,
          previousPlayerId: savedSession.currentPlayerId
        });
      }, 1000); // Small delay to ensure socket is ready

      setReconnectAttempted(true);
    }
  }, [reconnectAttempted, isDemoMode, isDemoMaster]);

  // Auto-save session state when it changes
  useEffect(() => {
    if (gameState !== 'menu' && playerName && roomCode && currentPlayerId) {
      saveSessionState(gameState, playerName, roomCode, currentPlayerId, currentRoom);
    }
  }, [gameState, playerName, roomCode, currentPlayerId, currentRoom]);

  // Keep filledBlanks synchronized with blackCard changes
  useEffect(() => {
    if (blackCard && blackCard.text) {
      const newBlanks = parseBlackCardBlanks(blackCard.text);
      setFilledBlanks(newBlanks);
      setSelectedCards([]);
      setIsSelectionConfirmed(false);
    }
  }, [blackCard]);

  // Check landscape orientation
  useEffect(() => {
    const checkOrientation = () => {
      const isLandscapeMode = window.innerWidth > window.innerHeight;
      setIsLandscape(isLandscapeMode);
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlRoomCode = urlParams.get('room');
    if (urlRoomCode) {
      setRoomCode(urlRoomCode.toUpperCase());
      setJoinMode(true);
    }

    const handleClickOutside = (event) => {
      if (qrRef.current && !qrRef.current.contains(event.target)) {
        setShowQR(false);
      }
    };

    if (showQR) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showQR]);

  useEffect(() => {
    socket.on('roomCreated', ({ roomCode, playerId, room }) => {
      setRoomCode(roomCode);
      setCurrentPlayerId(playerId);
      setPlayers(room.players);
      setCurrentRoom(room);
      setGameState('lobby');
      window.history.pushState({}, '', `?room=${roomCode}`);
      generateQRCode(roomCode);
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
      setMasterVotes({});
    });

    socket.on('masterVoteReceived', ({ votes, room }) => {
      setMasterVotes(votes || {});
      setCurrentRoom(room);
    });

    socket.on('kickVoteReceived', ({ votes, targetId }) => {
      setKickVotes(prev => ({ ...prev, [targetId]: votes }));
    });

    socket.on('roundStarted', (room) => {
      setGameState('playing');
      setBlackCard(room.blackCard);
      setPlayers(room.players);
      setSelectedCards([]);
      setSubmissions([]);
      setIsSelectionConfirmed(false);
      setCurrentWinner(null);
      setShowWinnerMessage(false);
      
      // Force immediate initialization of filledBlanks
      const newBlanks = parseBlackCardBlanks(room.blackCard?.text || '');
      console.log('🎮 roundStarted: initializing blanks', newBlanks);
      setFilledBlanks(newBlanks);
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
      setCurrentWinner({ id: winnerId, name: winnerName });
      
      // Show different messages based on player type
      if (winnerId === currentPlayerId) {
        setWinnerMessage(`🎉 Hai vinto questo round!`);
      } else if (isMaster()) {
        setWinnerMessage(`⏳ Attendere il prossimo round...`);
      } else {
        setWinnerMessage(`❌ Hai perso questo turno. Vince: ${winnerName}`);
      }
      
      setShowWinnerMessage(true);
    });

    socket.on('playerKicked', ({ targetId, room }) => {
      setPlayers(room.players);
      setCurrentRoom(room);
      setKickVotes(prev => {
        const newVotes = { ...prev };
        delete newVotes[targetId];
        return newVotes;
      });
      if (targetId === currentPlayerId) {
        alert('Sei stato espulso dalla stanza');
        leaveRoom();
      }
    });

    socket.on('playerLeft', (room) => {
      setPlayers(room.players);
      setCurrentRoom(room);
    });

    socket.on('playerDisconnected', ({ playerId, room }) => {
      // Update players list to show disconnection status
      setPlayers(room.players);
      setCurrentRoom(room);
      
      // If current player disconnected, show reconnection message
      if (playerId === currentPlayerId) {
        setIsAttemptingReconnect(true);
        setGameState('menu');
      }
    });

    socket.on('playerReconnected', ({ playerId, room }) => {
      setPlayers(room.players);
      setCurrentRoom(room);
      
      // If current player reconnected, update state
      if (playerId === currentPlayerId) {
        setIsAttemptingReconnect(false);
      }
    });

    socket.on('reconnected', ({ playerId, room, hand }) => {
      setIsAttemptingReconnect(false);
      setCurrentPlayerId(playerId);
      setPlayers(room.players);
      setWhiteCards(hand || []);
      setCurrentRoom(room);
      
      // Set the game state based on room state
      if (room.gameState === 'lobby') {
        setGameState('lobby');
      } else if (room.gameState === 'voting') {
        setGameState('voting');
      } else if (room.gameState === 'playing') {
        setGameState('playing');
        setBlackCard(room.blackCard);
        setFilledBlanks(parseBlackCardBlanks(room.blackCard?.text || ''));
        setSelectedCards([]); // Clear selected cards when reconnecting
      } else if (room.gameState === 'judging') {
        setGameState('judging');
      }
      
      // Clear reconnection attempt flag
      setReconnectAttempted(false);
    });

    socket.on('reconnectionFailed', ({ message }) => {
      setIsAttemptingReconnect(false);
      setReconnectAttempted(false);
      // Clear cookies if reconnection failed
      clearSessionState();
      alert(message || 'Impossibile riconnettersi alla stanza. Potrebbe essere stata eliminata.');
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
      socket.off('kickVoteReceived');
      socket.off('roundStarted');
      socket.off('handUpdate');
      socket.off('cardsSubmitted');
      socket.off('judgingPhase');
      socket.off('winnerSelected');
      socket.off('playerKicked');
      socket.off('playerLeft');
      socket.off('playerDisconnected');
      socket.off('playerReconnected');
      socket.off('reconnected');
      socket.off('reconnectionFailed');
      socket.off('error');
    };


  }, [currentPlayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const leaveRoom = useCallback(() => {
    if (roomCode) {
      socket.emit('leaveRoom', { roomCode });
    }
    
    // Clear session cookies since user is leaving voluntarily
    clearSessionState();
    
    // Reset completo dello state
    setGameState('menu');
    setPlayers([]);
    setCurrentPlayerId(null);
    setRoomCode('');
    setWhiteCards([]);
    setSelectedCards([]);
    setFilledBlanks([]);
    setSubmissions([]);
    setIsFullscreen(false);
    setShowPlayers(false);
    setShowCopied(false);
    setCurrentRoom(null);
    setJoinMode(false);
    setShowQR(false);
    setQrCodeDataUrl('');
    setMasterVotes({});
    setKickVotes({});
    setHoveredCard(null);
    setIsLandscape(true);
    setIsAttemptingReconnect(false);
    setReconnectAttempted(false);
    setCurrentSlideIndex(0);
    setShowWinnerModal(false);
    setSelectedSubmission(null);
    setIsSelectionConfirmed(false);
    setCurrentWinner(null);
    setShowWinnerMessage(false);

    window.history.pushState({}, '', '/');
  }, [roomCode, setIsFullscreen]);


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
    
    // If all blanks are filled and user clicks a new card, reset and start new selection
    const allBlanksFilled = filledBlanks.every(blank => blank.filled);
    if (allBlanksFilled) {
      setSelectedCards([]);
      setFilledBlanks(parseBlackCardBlanks(blackCard?.text || ''));
    }
    
    // Find the first empty blank and fill it directly
    const emptyBlankIndex = filledBlanks.findIndex(blank => !blank.filled);
    
    if (emptyBlankIndex !== -1) {
      const newFilledBlanks = [...filledBlanks];
      newFilledBlanks[emptyBlankIndex] = { filled: true, card };
      setFilledBlanks(newFilledBlanks);
      setSelectedCards([...selectedCards, card]);
    }
  };

  const handleCardDoubleClick = (card) => {
    if (selectedCards.some(c => c.id === card.id)) return;

    // Find the first empty blank
    const emptyBlankIndex = filledBlanks.findIndex(blank => !blank.filled);

    if (emptyBlankIndex !== -1) {
      const newFilledBlanks = [...filledBlanks];
      newFilledBlanks[emptyBlankIndex] = { filled: true, card };
      setFilledBlanks(newFilledBlanks);
      setSelectedCards([...selectedCards, card]);
    }
  };

  const submitCards = () => {
    if (selectedCards.length !== blackCard.buchi) return;

    const cardIds = selectedCards.map(c => c.id);
    socket.emit('submitCards', { roomCode, cardIds });
    setIsSelectionConfirmed(true);
  };

  const parseBlackCardBlanks = (text) => {
    if (!text) return [{ filled: false, card: null }];
    
    // Split by ___ to find blanks
    const parts = text.split('___');
    const blanks = [];
    for (let i = 0; i < parts.length - 1; i++) {
      blanks.push({ filled: false, card: null });
    }
    
    // Ensure at least one blank exists
    if (blanks.length === 0) {
      return [{ filled: false, card: null }];
    }
    
    return blanks;
  };

  const renderBlackCardWithBlanks = () => {
    console.log('🎨 renderBlackCardWithBlanks called', { blackCard, filledBlanks, isMaster: isMaster() });
    
    if (!blackCard?.text) {
      console.log('❌ No blackCard or text');
      return null;
    }

    if (isMaster()) {
      console.log('👑 Master mode - showing full card');
      return (
        <p className="text-2xl font-bold leading-relaxed text-left" style={{fontFamily: 'Arial Black, sans-serif'}}>
          {blackCard.text}
        </p>
      );
    }

    // For non-master players, show blanks with full-width card
    const parts = blackCard.text.split('___');
    const elements = [];
    console.log('📝 Parsed parts:', parts);

    parts.forEach((part, index) => {
      elements.push(
        <span key={`text-${index}`}>{part}</span>
      );

      if (index < parts.length - 1) {
        // Always show a blank, even if filledBlanks is empty
        const blank = filledBlanks[index] || { filled: false, card: null };
        console.log(`🕳️ Blank ${index}:`, blank);
        elements.push(
          <span
            key={`blank-${index}`}
            className={`inline-block mx-2 px-3 py-1 border-2 border-dashed border-white rounded min-w-24 min-h-8 text-center ${
              blank.filled ? 'bg-white text-black' : 'bg-gray-600 text-white'
            }`}
          >
            {blank.filled ? blank.card.text : '____'}
          </span>
        );
      }
    });

    // If no blanks were found in the text, show at least one blank
    if (elements.length === 1) {
      console.log('🆘 No blanks found, adding default blank');
      elements.push(
        <span
          key="default-blank"
          className="inline-block mx-2 px-3 py-1 border-2 border-dashed border-white rounded min-w-24 min-h-8 text-center bg-gray-600 text-white"
        >
          ____
        </span>
      );
    }

    console.log('🎨 Final elements:', elements);
    return (
      <p className="text-2xl font-bold leading-relaxed text-left" style={{fontFamily: 'Arial Black, sans-serif'}}>
        {elements}
      </p>
    );
  };



  const forceJudging = () => {
    socket.emit('forceJudging', { roomCode });
  };

  // Create filled black cards from submissions
  const createFilledBlackCards = useCallback(() => {
    if (!blackCard || !submissions || submissions.length === 0) return [];
    
    return submissions.map((submission, index) => {
      // Create filled blanks array for proper rendering
      const parts = blackCard.text.split('___');
      const filledBlanks = [];
      
      parts.forEach((part, partIndex) => {
        filledBlanks.push({ text: part, type: 'text' });
        if (partIndex < parts.length - 1 && submission.cards[partIndex]) {
          filledBlanks.push({ 
            text: submission.cards[partIndex].text, 
            type: 'card',
            card: submission.cards[partIndex]
          });
        }
      });
      
      // Also create the full filled text as fallback
      let filledText = blackCard.text;
      submission.cards.forEach((card) => {
        filledText = filledText.replace('___', card.text);
      });
      
      return {
        id: `filled-black-${index}`,
        playerId: submission.playerId,
        playerName: submission.playerName || `Giocatore ${index + 1}`,
        text: filledText,
        filledBlanks: filledBlanks,
        originalSubmission: submission
      };
    });
  }, [blackCard, submissions]);

  // Shuffle the filled cards
  const shuffleArray = (array) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  // Navigate slideshow
  const nextSlide = () => {
    const filledCards = createFilledBlackCards();
    if (filledCards.length > 0) {
      setCurrentSlideIndex((prev) => (prev + 1) % filledCards.length);
    }
  };

  const prevSlide = () => {
    const filledCards = createFilledBlackCards();
    if (filledCards.length > 0) {
      setCurrentSlideIndex((prev) => (prev - 1 + filledCards.length) % filledCards.length);
    }
  };

  // Handle card selection for winner
  const handleCardSelection = (submission) => {
    setSelectedSubmission(submission);
    setShowWinnerModal(true);
  };

  const confirmWinner = () => {
    if (selectedSubmission) {
      socket.emit('selectWinner', { roomCode, winnerId: selectedSubmission.playerId });
      setShowWinnerModal(false);
      setSelectedSubmission(null);
    }
  };

  const cancelWinnerSelection = () => {
    setShowWinnerModal(false);
    setSelectedSubmission(null);
  };

  // Helper functions - define early to avoid hoisting issues
  const getCurrentPlayer = useCallback(() => {
    return players.find(p => p.id === currentPlayerId);
  }, [players, currentPlayerId]);

  const isMaster = useCallback(() => {
    const player = getCurrentPlayer();
    return player?.isMaster || false;
  }, [getCurrentPlayer]);

  const isRoomHost = () => {
    const player = getCurrentPlayer();
    return player?.isHost || false;
  };

  // Reset slideshow when submissions change
  useEffect(() => {
    if (gameState === 'judging' && isMaster()) {
      setCurrentSlideIndex(0);
      setShowWinnerModal(false);
      setSelectedSubmission(null);
    }
  }, [gameState, isMaster]);


  const copyRoomCode = () => {
    const shareUrl = `${window.location.origin}?room=${roomCode}`;
    navigator.clipboard.writeText(shareUrl);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);
  };

  const generateQRCode = (code) => {
    const shareUrl = `${window.location.origin}?room=${code}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(shareUrl)}`;
    setQrCodeDataUrl(qrUrl);
  };

  const toggleQRCode = () => {
    if (!showQR && !qrCodeDataUrl) {
      generateQRCode(roomCode);
    }
    setShowQR(!showQR);
  };

  const voteToRemove = (playerId) => {
    if (window.confirm('Vuoi votare per espellere questo giocatore?')) {
      socket.emit('voteKick', { roomCode, targetId: playerId });
    }
  };

  const getVoteCount = (playerId, votesObj) => {
    return Object.values(votesObj).filter(id => id === playerId).length;
  };

  const hasVoted = (votesObj) => {
    return currentPlayerId in votesObj;
  };

  // Show landscape prompt if in portrait mode during gameplay
  if (!isLandscape && gameState === 'playing' && !isMaster()) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black text-white">
        <div className="text-center p-8 max-w-md">
          <div className="mb-8">
            <div className="w-32 h-20 bg-white/20 rounded-lg mx-auto mb-4 flex items-center justify-center">
              <div className="w-16 h-10 bg-white/40 rounded"></div>
            </div>
            <RotateCcw className="w-16 h-16 mx-auto text-white/60 animate-spin-slow" />
          </div>
          <h2 className="text-3xl font-bold mb-4">Ruota il Dispositivo</h2>
          <p className="text-xl text-white/80 mb-6">
            Gira il telefono in orizzontale per una migliore esperienza di gioco
          </p>
          <button
            onClick={() => setIsLandscape(true)}
            className="px-8 py-4 bg-white text-black rounded-xl font-bold text-lg hover:bg-gray-200 transition-colors"
          >
            Continua Comunque
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white p-4 relative overflow-hidden">
      {/* Messaggio di vittoria/sconfitta */}
      {showWinnerMessage && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in"
          onClick={closeWinnerMessage}
        >
          <div 
            className={`rounded-3xl p-8 shadow-2xl max-w-md mx-4 transform hover:scale-105 transition-all duration-300 cursor-pointer border-4 border-white/30 ${
              currentWinner?.id === currentPlayerId
                ? 'bg-gradient-to-r from-green-400 to-green-600'
                : isMaster()
                ? 'bg-gradient-to-r from-blue-400 to-blue-600'
                : 'bg-gradient-to-r from-red-500 to-red-700'
            } text-white`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              {currentWinner?.id === currentPlayerId ? (
                <Crown className="w-16 h-16 mx-auto mb-4 text-yellow-100 animate-bounce" />
              ) : isMaster() ? (
                <Crown className="w-16 h-16 mx-auto mb-4 text-blue-100 animate-pulse" />
              ) : (
                <X className="w-16 h-16 mx-auto mb-4 text-red-100" />
              )}
              <h2 className="text-3xl font-black mb-2" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
                {currentWinner?.id === currentPlayerId
                  ? 'VITTORIA!'
                  : isMaster()
                  ? 'ATTESA'
                  : 'SCONFITTA'
                }
              </h2>
              <p className="text-xl font-bold leading-tight">
                {winnerMessage}
              </p>
              <p className="text-sm mt-4 text-white/80">
                Clicca per continuare
              </p>
            </div>
          </div>
        </div>
      )}

      <button
        onClick={toggleFullscreen}
        className="fixed top-4 right-4 z-50 p-3 bg-white/10 hover:bg-white/20 rounded-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
      >
        <Maximize className="w-5 h-5" />
      </button>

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
                  {kickVotes[player.id] > 0 && (
                    <span className="text-xs bg-red-600/50 px-2 py-1 rounded">
                      {kickVotes[player.id]} voti
                    </span>
                  )}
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
        {gameState === 'menu' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center space-y-8">
              <h1 className="text-7xl font-black mb-4 bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent" style={{fontFamily: 'Impact, "Arial Black", sans-serif'}}>
                CARTE CONTRO<br/>LA PERDIZIONE
              </h1>
              <p className="text-xl text-white/70 mb-8">Un gioco orribilmente divertente</p>
              
              {isAttemptingReconnect && (
                <div className="mb-8 p-6 bg-blue-500/20 backdrop-blur-sm rounded-2xl border border-blue-400/30">
                  <div className="flex items-center justify-center gap-3 mb-2">
                    <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xl font-bold text-blue-300">Riconnessione in corso...</span>
                  </div>
                  <p className="text-blue-200/80">
                    Tentativo di riconnessione alla stanza {roomCode}
                  </p>
                  <button
                    onClick={() => {
                      setIsAttemptingReconnect(false);
                      setReconnectAttempted(false);
                      clearSessionState();
                    }}
                    className="mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm transition-colors"
                  >
                    Annulla
                  </button>
                </div>
              )}
              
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
                        window.history.pushState({}, '', '/');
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
                    title="Copia link"
                  >
                    {showCopied ? <Check className="w-6 h-6 text-green-400" /> : <Copy className="w-6 h-6" />}
                  </button>
                  <button
                    onClick={toggleQRCode}
                    className="p-3 bg-white/10 hover:bg-white/20 rounded-lg transition-all hover:scale-110"
                    title="Mostra QR Code"
                  >
                    <QrCode className="w-6 h-6" />
                  </button>
                </div>

                {showQR && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
                    <div ref={qrRef} className="bg-white p-8 rounded-2xl shadow-2xl">
                      <h3 className="text-black text-2xl font-bold mb-4 text-center">Scansiona per entrare</h3>
                      {qrCodeDataUrl && (
                        <img 
                          src={qrCodeDataUrl} 
                          alt="QR Code" 
                          className="w-80 h-80 mx-auto"
                        />
                      )}
                      <p className="text-black text-center mt-4 font-mono text-lg">
                        Codice: {roomCode}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-3 mb-8">
                  {players.map((player) => (
                    <div
                      key={player.id}
                      className="p-4 bg-white/5 rounded-lg"
                    >
                      <span className="text-xl">{player.name}</span>
                    </div>
                  ))}
                </div>

                {isRoomHost() && players.length >= 3 && (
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
                {!isRoomHost() && players.length >= 3 && (
                  <p className="text-white/60">In attesa che l'host avvii la votazione...</p>
                )}
              </div>
            </div>
          </div>
        )}

        {gameState === 'voting' && (
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center space-y-8 max-w-2xl w-full">
              <h2 className="text-5xl font-black mb-8 flex items-center justify-center gap-4">
                <Crown className="w-12 h-12 text-yellow-400" />
                Vota il Master
              </h2>
              
              <div className="grid grid-cols-2 gap-4">
                {players.map((player) => {
                  const votes = getVoteCount(player.id, masterVotes);
                  const voted = hasVoted(masterVotes);
                  
                  return (
                    <button
                      key={player.id}
                      onClick={() => voteForMaster(player.id)}
                      disabled={voted}
                      className={`p-6 rounded-xl font-bold text-xl transition-all duration-300 ${
                        voted ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'
                      } bg-white/10 hover:bg-white/20 relative`}
                    >
                      {player.name}
                      {votes > 0 && (
                        <span className="absolute top-2 right-2 bg-yellow-500 text-black text-sm px-2 py-1 rounded-full">
                          {votes}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              
              {hasVoted(masterVotes) && (
                <p className="text-white/70 animate-pulse">
                  Hai votato! Aspettando gli altri...
                </p>
              )}
            </div>
          </div>
        )}

        {gameState === 'playing' && (
          <div className={`min-h-screen ${!isMaster() ? 'pb-64' : 'pb-8'} pt-8`}>
            <div className="mb-8 flex justify-center items-center gap-6">
              <div className={`bg-black rounded-xl p-6 shadow-2xl transform hover:scale-105 transition-transform duration-300 ${
                isMaster() ? 'w-80 h-56' : 'w-full max-w-6xl h-auto'
              }`}>
                {renderBlackCardWithBlanks()}
              </div>
              {!isMaster() && filledBlanks.every(blank => blank.filled) && (
                <button
                  onClick={submitCards}
                  disabled={isSelectionConfirmed}
                  className={`px-8 py-3 rounded-xl font-bold transition-all duration-300 shadow-xl whitespace-nowrap ${
                    isSelectionConfirmed 
                      ? 'bg-gray-600 text-gray-400 cursor-not-allowed' 
                      : 'bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 hover:scale-105'
                  }`}
                >
                  {isSelectionConfirmed ? 'Confermato' : 'Conferma Selezione'}
                </button>
              )}
            </div>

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


            {!isMaster() && whiteCards.length > 0 && (
              <div className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/90 via-black/50 to-transparent pb-4">
                <div className="overflow-x-auto scrollbar-hide px-4" style={{height: '220px'}}>
                  <div className="flex justify-center items-end gap-3" style={{width: `${whiteCards.length * 180}px`}}>
                    {whiteCards.map((card, index) => {
                      const arcProgress = (index - (whiteCards.length - 1) / 2) / (whiteCards.length - 1);
                      //TODO: manage the card fan progression
                      const curveHeight = Math.abs(arcProgress) * 20;
                      const overlapOffset = arcProgress * 10;
                      const isHovered = hoveredCard?.id === card.id;
                      const isSelected = selectedCards.some(c => c.id === card.id);
                      
                      return (
                        <div
                          key={card.id}
                          className={isSelected ? "relative flex-shrink-0 mt-20 opacity-30" : "relative flex-shrink-0 mt-20 opacity-100"
                          }
                          style={{
                            transform: `${isHovered ?
                              'translateX(0px) translateY(-5rem)' :
                              `translateX(${overlapOffset}px) translateY(${curveHeight}px)`
                            }`,
                            transformOrigin: 'bottom center',
                            transition: 'all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                            zIndex: isHovered ? 300 : Math.floor((1 - Math.abs(arcProgress)) * 50) + 10,
                          }}
                          onMouseEnter={() => setHoveredCard(card)}
                          onMouseLeave={() => setHoveredCard(null)}
                          onTouchStart={() => setHoveredCard(card)}
                          onTouchEnd={() => setHoveredCard(null)}
                        >
                          <button
                            onClick={() => handleCardClick(card)}
                            onDoubleClick={() => handleCardDoubleClick(card)}
                            disabled={isSelected}
                            className={`w-40 h-56 bg-white text-black rounded-xl flex px-4 py-8 shadow-xl transition-all duration-300 ${
                              isHovered ? 'shadow-2xl shadow-white/50 shadow-3xl' : 'shadow-xl'
                            } ${
                              isSelected
                                ? 'cursor-not-allowed'
                                : 'cursor-pointer hover:bg-gray-50'
                            }`}
                          >
                            <p className="text-sm font-bold text-left leading-tight" style={{fontFamily: 'Arial, sans-serif'}}>
                              {card.text}
                            </p>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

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

        {gameState === 'judging' && isMaster() && (() => {
          const filledCards = createFilledBlackCards();
          const shuffledCards = shuffleArray(filledCards);
          const currentCard = shuffledCards[currentSlideIndex] || filledCards[0];

          return (
            <div className="min-h-screen py-8">
              <h3 className="text-3xl font-bold mb-8 text-center flex items-center justify-center gap-3">
                <Crown className="w-8 h-8 text-yellow-400" />
                Valuta le Carte Riempite
              </h3>

              {filledCards.length > 0 ? (
                <div className="flex items-center justify-center gap-8 mb-8">
                  <button
                    onClick={prevSlide}
                    className="p-4 bg-white/10 hover:bg-white/20 rounded-xl transition-all duration-300 hover:scale-110"
                    disabled={filledCards.length <= 1}
                  >
                    <ChevronLeft className="w-8 h-8" />
                  </button>

                  <div className="flex-1 max-w-4xl">
                    {currentCard && (
                      <div className="bg-black border-4 border-white rounded-xl p-8 shadow-2xl mb-4">
                        <p className="text-3xl font-bold leading-relaxed text-center text-white" style={{fontFamily: 'Arial Black, sans-serif'}}>
                          {currentCard.filledBlanks && currentCard.filledBlanks.length > 0 ? (
                            currentCard.filledBlanks.map((element, i) => (
                              element.type === 'text' ? (
                                <span key={i}>{element.text}</span>
                              ) : (
                                <span key={i} className="inline-block mx-1 px-2 py-1 bg-white text-black rounded border border-gray-400 font-bold">
                                  {element.text}
                                </span>
                              )
                            ))
                          ) : (
                            currentCard.text
                          )}
                        </p>
                      </div>
                    )}
                    
                    <button
                      onClick={() => handleCardSelection(currentCard?.originalSubmission)}
                      className="w-full px-8 py-4 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-xl font-bold text-lg transition-all duration-300 hover:scale-105 shadow-xl"
                    >
                      Scegli questa Carta come Vincitrice
                    </button>
                  </div>

                  <button
                    onClick={nextSlide}
                    className="p-4 bg-white/10 hover:bg-white/20 rounded-xl transition-all duration-300 hover:scale-110"
                    disabled={filledCards.length <= 1}
                  >
                    <ChevronRight className="w-8 h-8" />
                  </button>
                </div>
              ) : (
                <div className="text-center mb-8">
                  <p className="text-xl text-white/70">Nessuna carta da valutare</p>
                </div>
              )}

              <div className="text-center">
                <p className="text-lg text-white/70 mb-2">
                  {filledCards.length > 0 && (
                    `Carta ${currentSlideIndex + 1} di ${filledCards.length}`
                  )}
                </p>
                <div className="flex justify-center gap-2">
                  {filledCards.map((_, index) => (
                    <div
                      key={index}
                      className={`w-3 h-3 rounded-full transition-all duration-300 ${
                        index === currentSlideIndex ? 'bg-white' : 'bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Modale di conferma */}
              {showWinnerModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm">
                  <div className="bg-gray-900 rounded-3xl p-8 max-w-md mx-4 border-2 border-white/20 shadow-2xl">
                    <h3 className="text-2xl font-bold mb-4 text-center">Conferma Vincitore</h3>
                    
                    {selectedSubmission && (
                      <div className="mb-6">
                        <div className="bg-black border-4 border-white rounded-xl p-6 mb-4">
                          <p className="text-lg font-bold text-center leading-relaxed text-white" style={{fontFamily: 'Arial Black, sans-serif'}}>
                            {(() => {
                              // Create filled blanks for modal preview
                              const parts = blackCard.text.split('___');
                              const filledBlanks = [];
                              
                              parts.forEach((part, partIndex) => {
                                filledBlanks.push({ text: part, type: 'text' });
                                if (partIndex < parts.length - 1 && selectedSubmission.cards[partIndex]) {
                                  filledBlanks.push({ 
                                    text: selectedSubmission.cards[partIndex].text, 
                                    type: 'card'
                                  });
                                }
                              });
                              
                              return filledBlanks.map((element, i) => (
                                element.type === 'text' ? (
                                  <span key={i}>{element.text}</span>
                                ) : (
                                  <span key={i} className="inline-block mx-1 px-2 py-1 bg-white text-black rounded border border-gray-400 font-bold">
                                    {element.text}
                                  </span>
                                )
                              ));
                            })()}
                          </p>
                        </div>
                        <p className="text-center text-white/70">
                          Confermi <strong>{selectedSubmission.playerName}</strong> come vincitore di questo round?
                        </p>
                      </div>
                    )}

                    <div className="flex gap-4">
                      <button
                        onClick={cancelWinnerSelection}
                        className="flex-1 px-6 py-3 bg-gray-600 hover:bg-gray-700 rounded-xl font-bold transition-colors"
                      >
                        No, Indietro
                      </button>
                      <button
                        onClick={confirmWinner}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-xl font-bold transition-all duration-300 hover:scale-105"
                      >
                        Sì, Conferma
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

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
