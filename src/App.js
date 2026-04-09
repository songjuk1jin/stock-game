import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import './App.css';

const USER_ID = 1;

// 배포 시 서버 주소를 환경 변수에서 가져오거나 로컬 주소를 사용합니다.
const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";

const CHARACTERS = {
  STUDENT: { name: 'Student (학생)', balance: 5000000, icon: '🎓', desc: '₩5M - Learning the basics' },
  SALARYMAN: { name: 'Salaryman (직장인)', balance: 20000000, icon: '💼', desc: '₩20M - Investing for future' },
  PRO: { name: 'Pro Trader (전업투자자)', balance: 100000000, icon: '📈', desc: '₩100M - High stakes trading' },
  GAMBLER: { name: 'Gambler (겜블러)', balance: 1000000, icon: '🎲', desc: '₩1M - Go big or go home' }
};

function App() {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [symbol, setSymbol] = useState('');
  const [stockData, setStockData] = useState(null);
  const [stockHistory, setStockHistory] = useState([]);
  const [userData, setUserData] = useState({ balance: 0, portfolio: [], character_type: 'STUDENT' });
  const [currentPrices, setCurrentPrices] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [showResults, setShowResults] = useState(false);

  const fetchUserInfo = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/user/${USER_ID}`);
      if (response.data.needs_setup) {
        setNeedsSetup(true);
      } else {
        setUserData(response.data);
        setNeedsSetup(false);
        if (response.data.portfolio && response.data.portfolio.length > 0) {
          const symbols = response.data.portfolio.map(item => item.symbol).join(',');
          const pricesRes = await axios.get(`${API_BASE_URL}/stocks/prices?symbols=${symbols}`);
          setCurrentPrices(pricesRes.data);
        }
      }
      setError(null);
    } catch (err) {
      console.error('Failed to fetch user info:', err);
      setError('Cannot connect to Backend Server.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshStockPrice = useCallback(async () => {
    if (!stockData || loading) return;
    try {
      const response = await axios.get(`${API_BASE_URL}/stock/${stockData.symbol}`);
      setStockData(prev => ({ ...prev, price: response.data.price }));
    } catch (err) {
      console.error('Failed to refresh stock price');
    }
  }, [stockData, loading]);

  useEffect(() => {
    fetchUserInfo();
    const userInfoInterval = setInterval(fetchUserInfo, 10000);
    return () => clearInterval(userInfoInterval);
  }, [fetchUserInfo]);

  useEffect(() => {
    const stockPriceInterval = setInterval(refreshStockPrice, 10000);
    return () => clearInterval(stockPriceInterval);
  }, [refreshStockPrice]);

  const handleSearchInputChange = async (e) => {
    const value = e.target.value;
    setSymbol(value);
    if (value.length >= 1) {
      try {
        const response = await axios.get(`${API_BASE_URL}/stocks/search?q=${value}`);
        setSearchResults(response.data);
        setShowResults(true);
      } catch (err) {
        setSearchResults([]);
      }
    } else {
      setSearchResults([]);
      setShowResults(false);
    }
  };

  const fetchStockPrice = async (targetSymbol) => {
    const sym = targetSymbol || symbol;
    if (!sym) return;
    setLoading(true);
    setError(null);
    setShowResults(false);
    try {
      const [priceRes, historyRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/stock/${sym}`),
        axios.get(`${API_BASE_URL}/stock/${sym}/history`)
      ]);
      setStockData(priceRes.data);
      setStockHistory(historyRes.data);
      setSymbol(priceRes.data.symbol);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.response?.data?.detail || 'Stock not found');
      setStockData(null);
    } finally {
      setLoading(false);
    }
  };

  const selectCharacter = async (charType) => {
    setLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/setup/${USER_ID}`, { character_type: charType });
      fetchUserInfo();
    } catch (err) {
      alert('Character setup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleTrade = async (type, targetSymbol = null, targetQuantity = null) => {
    const tradeSymbol = targetSymbol || stockData?.symbol;
    const tradeQty = targetQuantity || parseInt(quantity);
    
    if (!tradeSymbol || tradeQty <= 0) return;
    
    setLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/trade`, {
        user_id: USER_ID,
        symbol: tradeSymbol,
        quantity: tradeQty,
        type: type
      });
      fetchUserInfo();
    } catch (err) {
      alert(err.response?.data?.detail || 'Trade failed');
    } finally {
      setLoading(false);
    }
  };

  const resetAssets = () => {
    if (window.confirm('Are you sure you want to change your character? All current assets will be lost.')) {
      setNeedsSetup(true);
    }
  };

  const calculateTotalValue = () => {
    const portfolioValue = userData.portfolio.reduce((acc, item) => {
      const currentPrice = currentPrices[item.symbol] || item.average_price;
      return acc + (item.quantity * currentPrice);
    }, 0);
    return userData.balance + portfolioValue;
  };

  if (needsSetup) {
    return (
      <div className="App setup-screen">
        <h1>Pick Your Character</h1>
        <div className="character-grid">
          {Object.entries(CHARACTERS).map(([key, char]) => (
            <div key={key} className="char-card" onClick={() => selectCharacter(key)}>
              <span className="char-icon">{char.icon}</span>
              <h3>{char.name}</h3>
              <p>{char.desc}</p>
              <button className="select-btn">Select</button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const currentUserChar = CHARACTERS[userData.character_type] || CHARACTERS.STUDENT;

  return (
    <div className="App" onClick={() => setShowResults(false)}>
      <header className="App-header">
        <div className="header-top">
          <div className="user-profile">
            <span className="char-avatar">{currentUserChar.icon}</span>
            <div>
              <h1>{currentUserChar.name}</h1>
              <p className="char-type-label">Character Type</p>
            </div>
          </div>
          <button className="reset-btn" onClick={resetAssets}>Change Character</button>
        </div>
        <div className="user-summary">
          <div className="summary-item">
            <span className="label">Cash:</span>
            <span className="value">₩{userData.balance.toLocaleString()}</span>
          </div>
          <div className="summary-item highlight">
            <span className="label">Total Value:</span>
            <span className="value">₩{calculateTotalValue().toLocaleString()}</span>
          </div>
        </div>
      </header>
      
      <main>
        <div className="search-wrapper" onClick={(e) => e.stopPropagation()}>
          <div className="search-container">
            <input
              type="text"
              placeholder="Search Name or Symbol (e.g. 삼성, AAPL...)"
              value={symbol}
              onChange={handleSearchInputChange}
              onKeyPress={(e) => e.key === 'Enter' && fetchStockPrice()}
            />
            <button onClick={() => fetchStockPrice()} disabled={loading}>Search</button>
          </div>
          {showResults && searchResults.length > 0 && (
            <div className="search-results-list">
              {searchResults.map((item) => (
                <div 
                  key={item.symbol} 
                  className="search-item" 
                  onClick={() => fetchStockPrice(item.symbol)}
                >
                  <span className="name">{item.name}</span>
                  <span className="symbol">{item.symbol}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && <div className="error-message">{error}</div>}

        <div className="content-grid">
          {stockData && (
            <div className="stock-detail-section">
              <div className="stock-card">
                <h2>{stockData.name} ({stockData.symbol})</h2>
                <div className="price-info">
                  <span className="current-price">{stockData.price} {stockData.currency}</span>
                </div>
                
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={stockHistory}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" hide />
                      <YAxis domain={['auto', 'auto']} hide />
                      <Tooltip />
                      <Line type="monotone" dataKey="price" stroke="#8884d8" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="trade-controls">
                   <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                   <div className="trade-actions">
                      <button className="buy-btn" onClick={() => handleTrade('BUY')}>Buy</button>
                      <button className="sell-btn" onClick={() => handleTrade('SELL')}>Sell</button>
                   </div>
                </div>
              </div>
            </div>
          )}

          <div className="portfolio-section">
             <h2>My Portfolio</h2>
             {userData.portfolio.length === 0 ? (
               <p className="empty-msg">Start by searching and buying stocks!</p>
             ) : (
               <div className="table-wrapper">
                 <table className="portfolio-table">
                   <thead>
                     <tr>
                       <th>Symbol</th>
                       <th>Qty</th>
                       <th>Avg</th>
                       <th>Current</th>
                       <th>Profit</th>
                       <th>Actions</th>
                     </tr>
                   </thead>
                   <tbody>
                     {userData.portfolio.map((item) => {
                       const currentPrice = currentPrices[item.symbol] || 0;
                       const profit = currentPrice ? (currentPrice - item.average_price) * item.quantity : 0;
                       const profitPct = currentPrice ? ((currentPrice / item.average_price) - 1) * 100 : 0;
                       return (
                         <tr key={item.id}>
                           <td>{item.symbol}</td>
                           <td>{item.quantity}</td>
                           <td>{item.average_price.toFixed(2)}</td>
                           <td>{currentPrice ? currentPrice.toFixed(2) : '-'}</td>
                           <td className={profit >= 0 ? 'plus' : 'minus'}>
                             {profit.toLocaleString()} ({profitPct.toFixed(2)}%)
                           </td>
                           <td className="action-cells">
                             <button className="view-btn-small" onClick={() => fetchStockPrice(item.symbol)}>View</button>
                             <button className="buy-btn-small" onClick={() => handleTrade('BUY', item.symbol, 1)}>+1</button>
                             <button className="sell-btn-small" onClick={() => handleTrade('SELL', item.symbol, 1)}>-1</button>
                           </td>
                         </tr>
                       );
                     })}
                   </tbody>
                 </table>
               </div>
             )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
