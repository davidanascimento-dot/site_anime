import express from "express";
import Redis from "ioredis";

const app = express();
const PORT = process.env.PORT || 3000;

// Redis connection (optional - works without it too)
let redis;
try {
  if (process.env.REDIS_URL) {
    redis = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      retryStrategy: () => null, // Don't retry on connection failure
    });
    redis.on("error", () => {}); // Silenciar erros de conexão
  }
} catch {}

// User-Agent rotation (anti-bot)
const USER_AGENTS = [
  "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 12; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Mobile Safari/537.36",
];

function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

// Cache helpers
async function getCache(key) {
  if (!redis) return null;
  try {
    const val = await redis.get(key);
    return val ? JSON.parse(val) : null;
  } catch { return null; }
}

async function setCache(key, val, ttl = 86400) {
  if (!redis) return;
  try {
    await redis.setex(key, ttl, JSON.stringify(val));
  } catch {}
}

// Sleep helper
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Proxy endpoint
app.get("/api/mangadex/*", async (req, res) => {
  const start = Date.now();
  
  try {
    // Extract path after /api/mangadex/
    const path = req.params[0] || "";
    const search = req.url.includes("?") ? req.url.split("?")[1] : "";
    const targetUrl = `https://api.mangadex.org/${path}${search ? "?" + search : ""}`;
    const cacheKey = `mangadex:${path}:${search}`;
    
    console.log(`[${new Date().toISOString()}] ${req.method} ${targetUrl}`);

    // 1. Check cache first
    const cached = await getCache(cacheKey);
    if (cached) {
      console.log(`[CACHE HIT] ${targetUrl} (${Date.now() - start}ms)`);
      return res.json({ ...cached, cached: true, stale: false });
    }

    // 2. Build request with real browser headers
    const headers = {
      "User-Agent": randomUA(),
      "Accept": "application/json",
      "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
      "Referer": "https://mangadex.org/",
      "Origin": "https://mangadex.org",
      "Accept-Encoding": "gzip, deflate, br",
      "Connection": "keep-alive",
    };

    // 3. Retry with exponential backoff
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        
        const response = await fetch(targetUrl, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
            "Accept": "application/json",
            "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
            "Referer": "https://mangadex.org/",
            "Origin": "https://mangadex.org",
            "Accept-Encoding": "gzip, deflate, br",
            "Connection": "keep-alive",
          },
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (response.status === 429 || response.status >= 500) {
          if (attempt < 2) {
            await sleep(1000 * (attempt + 1));
            continue;
          }
        }

        if (!response.ok) {
          const text = await response.text();
          throw new Error(`MangaDex ${response.status}: ${text.slice(0, 200)}`);
        }

        const data = await response.json();
        
        // Cache successful response
        await setCache(cacheKey, data, 86400); // 24h cache
        
        const elapsed = Date.now() - start;
        console.log(`[OK] ${targetUrl} (${elapsed}ms)`);
        return res.json({ ...data, cached: false, elapsed });

      } catch (err) {
        if (attempt === 2) throw err;
        await sleep(1000 * (attempt + 1));
      }
    }

  } catch (err) {
    console.error(`[ERROR] ${targetUrl}:`, err.message);
    
    // Try to serve stale cache as fallback
    const stale = await getCache(cacheKey);
    if (stale) {
      console.log(`[STALE FALLBACK] ${targetUrl}`);
      return res.json({ ...stale, cached: true, stale: true });
    }
    
    return res.status(502).json({ 
      error: "MangaDex API unavailable", 
      detail: err.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Health check
app.get("/health", (req, res) => {
  res.json({ 
    status: "ok", 
    timestamp: new Date().toISOString(),
    redis: redis ? "connected" : "disabled"
  });
});

// Root
app.get("/", (req, res) => {
  res.json({ 
    name: "MangaHub Proxy",
    version: "1.0.0",
    endpoints: {
      "GET /api/mangadex/*": "Proxy para MangaDex API",
      "GET /health": "Health check"
    }
  });
});

app.listen(PORT, () => {
  console.log(`🚀 MangaHub Proxy running on port ${PORT}`);
  console.log(`   Redis: ${redis ? "enabled" : "disabled (in-memory only)"}`);
});