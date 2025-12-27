import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Save, X, AlertCircle, Lock, LogOut, Eye, EyeOff } from 'lucide-react';



// Rileva se siamo in localhost per usare sempre localhost:3000
const isDevelopment = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

// In produzione usa l'URL corrente, in sviluppo usa localhost
const API_URL = isDevelopment 
  ? 'http://localhost:3000' 
  : window.location.origin;

// Funzione per normalizzare gli URL e prevenire doppi slash
const normalizeUrl = (baseUrl, path) => {
  return `${baseUrl}${path}`;
};

const AdminCards = () => {
  const [carteNere, setCarteNere] = useState([]);
  const [carteBianche, setCarteBianche] = useState([]);
  const [editingNera, setEditingNera] = useState(null);
  const [editingBianca, setEditingBianca] = useState(null);
  const [newNera, setNewNera] = useState({ text: '', buchi: 1 });
  const [newBianca, setNewBianca] = useState('');
  const [showAddNera, setShowAddNera] = useState(false);
  const [showAddBianca, setShowAddBianca] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Stati per l'autenticazione
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  // Verifica lo stato di autenticazione salvato al caricamento del componente
  useEffect(() => {
    const savedAuth = sessionStorage.getItem('admin_authenticated');
    if (savedAuth === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  // Carica le carte solo se autenticato
  useEffect(() => {
    if (isAuthenticated) {
      loadCards();
    }
  }, [isAuthenticated]);


  const loadCards = async () => {
    try {

      const response = await fetch(normalizeUrl(API_URL, `/api/cards`));
      const data = await response.json();
      setCarteNere(data.nere);
      setCarteBianche(data.bianche);
      setLoading(false);
    } catch (err) {
      setError('Errore nel caricamento delle carte');
      setLoading(false);
    }
  };


  const addCartaNera = async () => {
    // Validazione robusta dell'input
    if (!newNera.text || typeof newNera.text !== 'string' || newNera.text.trim().length === 0) {
      setError('Il testo della carta è obbligatorio');
      return;
    }

    if (!newNera.text.includes('___')) {
      setError('La carta deve contenere almeno un buco (___)');
      return;
    }

    if (typeof newNera.buchi !== 'number' || newNera.buchi < 1 || newNera.buchi > 3) {
      setError('Il numero di buchi deve essere tra 1 e 3');
      return;
    }

    // Sanitizza l'input
    const sanitizedCard = {
      text: newNera.text.trim(),
      buchi: parseInt(newNera.buchi)
    };
    


    try {

      const response = await fetch(normalizeUrl(API_URL, `/api/cards/nere`), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(sanitizedCard)
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const card = await response.json();
      setCarteNere([...carteNere, card]);
      setNewNera({ text: '', buchi: 1 });
      setShowAddNera(false);
      setError('');
    } catch (err) {
      setError('Errore nell\'aggiunta della carta: ' + err.message);
    }
  };


  const addCartaBianca = async () => {
    // Validazione robusta dell'input
    if (!newBianca || typeof newBianca !== 'string' || newBianca.trim().length === 0) {
      setError('Il testo della carta è obbligatorio');
      return;
    }

    if (newBianca.trim().length > 200) {
      setError('Il testo della carta è troppo lungo (max 200 caratteri)');
      return;
    }

    // Sanitizza l'input
    const sanitizedText = newBianca.trim();
    

    try {

      const response = await fetch(normalizeUrl(API_URL, `/api/cards/bianche`), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ text: sanitizedText })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      setCarteBianche([...carteBianche, sanitizedText]);
      setNewBianca('');
      setShowAddBianca(false);
      setError('');
    } catch (err) {
      setError('Errore nell\'aggiunta della carta: ' + err.message);
    }
  };


  const updateCartaNera = async (id) => {
    try {

      const response = await fetch(normalizeUrl(API_URL, `/api/cards/nere/${id}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingNera)
      });
      
      const updated = await response.json();
      setCarteNere(carteNere.map(c => c.id === id ? updated : c));
      setEditingNera(null);
    } catch (err) {
      setError('Errore nell\'aggiornamento della carta');
    }
  };



  const updateCartaBianca = async (index) => {
    try {
      await fetch(normalizeUrl(API_URL, `/api/cards/bianche/${index}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: editingBianca.text })
      });
      
      const newCards = [...carteBianche];
      newCards[index] = editingBianca.text;
      setCarteBianche(newCards);
      setEditingBianca(null);
    } catch (err) {
      setError('Errore nell\'aggiornamento della carta');
    }
  };



  const deleteCartaNera = async (id) => {
    if (!window.confirm('Sei sicuro di voler eliminare questa carta?')) return;
    
    try {
      await fetch(normalizeUrl(API_URL, `/api/cards/nere/${id}`), {
        method: 'DELETE'
      });
      
      setCarteNere(carteNere.filter(c => c.id !== id));
    } catch (err) {
      setError('Errore nell\'eliminazione della carta');
    }
  };



  const deleteCartaBianca = async (index) => {
    if (!window.confirm('Sei sicuro di voler eliminare questa carta?')) return;
    
    try {
      await fetch(normalizeUrl(API_URL, `/api/cards/bianche/${index}`), {
        method: 'DELETE'
      });
      
      setCarteBianche(carteBianche.filter((_, i) => i !== index));
    } catch (err) {
      setError('Errore nell\'eliminazione della carta');
    }
  };

  // Gestione autenticazione
  const handleLogin = () => {
    if (passwordInput === 'CasaDellaPerdizione!') {
      setIsAuthenticated(true);
      setAuthError('');
      setPasswordInput('');
      sessionStorage.setItem('admin_authenticated', 'true');
    } else {
      setAuthError('Password errata. Riprova.');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('admin_authenticated');
    // Reset degli stati delle carte
    setCarteNere([]);
    setCarteBianche([]);
    setLoading(false);
  };

  // Se non autenticato, mostra la schermata di login
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-8 max-w-md w-full mx-4 border border-white/20 shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Lock className="w-10 h-10 text-red-400" />
            </div>
            <h2 className="text-3xl font-black mb-2 bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent">
              Accesso Admin
            </h2>
            <p className="text-white/70">Inserisci la password per accedere alla gestione carte</p>
          </div>

          <div className="space-y-4">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password di accesso"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleLogin();
                  }
                }}
                className="w-full px-4 py-3 bg-white/10 rounded-xl border-2 border-white/20 focus:border-red-500 outline-none transition-all pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-white/60 hover:text-white"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {authError && (
              <div className="bg-red-600/20 border border-red-600 rounded-lg p-3 flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                <span className="text-red-200">{authError}</span>
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={!passwordInput.trim()}
              className="w-full px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 rounded-xl font-bold text-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl"
            >
              <Lock className="w-5 h-5 inline mr-2" />
              Accedi
            </button>
          </div>

          <div className="mt-6 text-center">
            <p className="text-white/50 text-sm">
              Area riservata per l'amministratore
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-2xl animate-pulse">Caricamento...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-5xl font-black bg-gradient-to-r from-red-500 via-purple-500 to-pink-500 bg-clip-text text-transparent">
            Gestione Carte
          </h1>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 rounded-xl border border-red-600/50 text-red-300 hover:text-red-200 transition-all duration-300"
            title="Logout"
          >
            <LogOut className="w-5 h-5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>

        {error && (
          <div className="bg-red-600/20 border border-red-600 rounded-lg p-4 mb-6 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
            <button onClick={() => setError('')} className="ml-auto">
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-8">
          {/* Carte Nere */}
          <div className="bg-white/10 rounded-2xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">Carte Nere</h2>
              <button
                onClick={() => setShowAddNera(!showAddNera)}
                className="p-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {showAddNera && (
              <div className="bg-black/30 rounded-lg p-4 mb-4">
                <input
                  type="text"
                  placeholder="Testo della carta (usa ___ per i buchi)"
                  value={newNera.text}
                  onChange={(e) => setNewNera({ ...newNera, text: e.target.value })}
                  className="w-full px-4 py-2 bg-white/10 rounded-lg border border-white/20 mb-2 outline-none focus:border-red-500"
                />
                <div className="flex gap-2">
                  <select
                    value={newNera.buchi}
                    onChange={(e) => setNewNera({ ...newNera, buchi: parseInt(e.target.value) })}
                    className="px-4 py-2 bg-white/10 rounded-lg border border-white/20 outline-none"
                  >
                    <option value={1}>1 buco</option>
                    <option value={2}>2 buchi</option>
                    <option value={3}>3 buchi</option>
                  </select>
                  <button
                    onClick={addCartaNera}
                    className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-bold transition-colors"
                  >
                    Aggiungi
                  </button>
                  <button
                    onClick={() => {
                      setShowAddNera(false);
                      setNewNera({ text: '', buchi: 1 });
                    }}
                    className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3 max-h-[600px] overflow-y-auto scrollbar-hide">
              {carteNere.map((carta) => (
                <div
                  key={carta.id}
                  className="bg-black border-2 border-white rounded-lg p-4"
                >
                  {editingNera?.id === carta.id ? (
                    <div>
                      <input
                        type="text"
                        value={editingNera.text}
                        onChange={(e) => setEditingNera({ ...editingNera, text: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 rounded border border-white/20 mb-2 outline-none"
                      />
                      <div className="flex gap-2">
                        <select
                          value={editingNera.buchi}
                          onChange={(e) => setEditingNera({ ...editingNera, buchi: parseInt(e.target.value) })}
                          className="px-3 py-1 bg-white/10 rounded border border-white/20 text-sm"
                        >
                          <option value={1}>1 buco</option>
                          <option value={2}>2 buchi</option>
                          <option value={3}>3 buchi</option>
                        </select>
                        <button
                          onClick={() => updateCartaNera(carta.id)}
                          className="p-1 bg-green-600 hover:bg-green-700 rounded transition-colors"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingNera(null)}
                          className="p-1 bg-white/10 hover:bg-white/20 rounded transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="font-bold mb-2">{carta.text}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-white/60">{carta.buchi} buchi</span>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setEditingNera(carta)}
                            className="p-1 bg-blue-600 hover:bg-blue-700 rounded transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteCartaNera(carta.id)}
                            className="p-1 bg-red-600 hover:bg-red-700 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 text-center text-white/60">
              Totale: {carteNere.length} carte
            </div>
          </div>

          {/* Carte Bianche */}
          <div className="bg-white/10 rounded-2xl p-6 border border-white/20">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">Carte Bianche</h2>
              <button
                onClick={() => setShowAddBianca(!showAddBianca)}
                className="p-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {showAddBianca && (
              <div className="bg-black/30 rounded-lg p-4 mb-4">
                <input
                  type="text"
                  placeholder="Testo della carta"
                  value={newBianca}
                  onChange={(e) => setNewBianca(e.target.value)}
                  className="w-full px-4 py-2 bg-white/10 rounded-lg border border-white/20 mb-2 outline-none focus:border-purple-500"
                />
                <div className="flex gap-2">
                  <button
                    onClick={addCartaBianca}
                    className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-bold transition-colors"
                  >
                    Aggiungi
                  </button>
                  <button
                    onClick={() => {
                      setShowAddBianca(false);
                      setNewBianca('');
                    }}
                    className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3 max-h-[600px] overflow-y-auto scrollbar-hide">
              {carteBianche.map((carta, index) => (
                <div
                  key={index}
                  className="bg-white text-black rounded-lg p-4"
                >
                  {editingBianca?.index === index ? (
                    <div>
                      <input
                        type="text"
                        value={editingBianca.text}
                        onChange={(e) => setEditingBianca({ ...editingBianca, text: e.target.value })}
                        className="w-full px-3 py-2 bg-gray-100 rounded border border-gray-300 mb-2 outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateCartaBianca(index)}
                          className="p-1 bg-green-600 text-white hover:bg-green-700 rounded transition-colors"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingBianca(null)}
                          className="p-1 bg-gray-300 hover:bg-gray-400 rounded transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <p className="font-bold flex-1">{carta}</p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditingBianca({ index, text: carta })}
                          className="p-1 bg-blue-600 text-white hover:bg-blue-700 rounded transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteCartaBianca(index)}
                          className="p-1 bg-red-600 text-white hover:bg-red-700 rounded transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 text-center text-white/60">
              Totale: {carteBianche.length} carte
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <a
            href="/"
            className="inline-block px-8 py-4 bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-700 hover:to-purple-700 rounded-xl font-bold text-lg transition-all duration-300 hover:scale-105"
          >
            Torna al Gioco
          </a>
        </div>
      </div>
    </div>
  );
};

export default AdminCards;