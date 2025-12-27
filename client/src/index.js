import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import AdminCards from './AdminCards';
import QRBoard from './QRBoard';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/admin" element={<AdminCards />} />
        <Route path="/qr" element={<QRBoard />} />
        {process.env.NODE_ENV === 'development' && (
          <>
            <Route path="/demo-master" element={<App />} />
            <Route path="/demo-player" element={<App />} />
          </>
        )}
        {/* Questo va alla fine !!! */}
        <Route path="/" element={<App />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
