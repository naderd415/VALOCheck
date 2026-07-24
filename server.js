// VALO Check V2 - Standalone Express Server
// Run: node server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));

// API Routes
const analyzeHandler = require('./api/analyze');
app.post('/api/analyze', (req, res) => analyzeHandler(req, res));

// GeoIP endpoint
app.get('/api/location', (req, res) => {
  const geo = {
    country: req.headers['x-vercel-ip-country'] || 'EG',
    region: req.headers['x-vercel-ip-country-region'] || '',
    city: req.headers['x-vercel-ip-city'] || '',
    source: 'header'
  };
  res.json(geo);
});

// Admin panel
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin', 'index.html')));
app.use('/admin', express.static(path.join(__dirname, 'admin')));

// Root route
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// SPA catch-all
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.listen(PORT, () => {
  console.log(`VALO Check V2 running on http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin`);
  if (!process.env.GEMINI_API_KEY) console.warn('WARNING: GEMINI_API_KEY not set.');
});
