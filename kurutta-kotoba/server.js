const express = require('express');
const cors = require('cors');
const https = require('https');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

// Serve static assets directly from root directory
app.use('/', express.static(__dirname));
app.use('/kurutta-kotoba', express.static(__dirname));

// Jisho Proxy Handler
const handleJishoProxy = (req, res) => {
  const keyword = req.query.keyword;
  if (!keyword) {
    return res.status(400).json({ error: 'Missing keyword parameter' });
  }

  const jishoUrl = `https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(keyword)}`;

  const options = {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  };

  const request = https.get(jishoUrl, options, (response) => {
    let rawData = '';
    response.on('data', (chunk) => { rawData += chunk; });
    response.on('end', () => {
      try {
        const parsedData = JSON.parse(rawData);
        res.json(parsedData);
      } catch (e) {
        res.status(500).json({ error: 'Invalid response from Jisho' });
      }
    });
  });

  request.on('error', (err) => {
    res.status(500).json({ error: 'Failed to connect to Jisho', details: err.message });
  });

  request.setTimeout(10000, () => {
    request.destroy();
    res.status(504).json({ error: 'Jisho request timed out' });
  });
};

app.get('/api/jisho', handleJishoProxy);
app.get('/kurutta-kotoba/api/jisho', handleJishoProxy);

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/kurutta-kotoba/`);
});