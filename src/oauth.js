// src/oauth.js
// Simple token store + verification utilities for MCP demo
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure your project has a `data` folder at the project root
const DATA_DIR = path.join(__dirname, "..", "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const TOKENS_FILE = path.join(DATA_DIR, "tokens.json");

/**
 * Load tokens array from disk. Returns [] if none.
 */
export function loadTokens() {
  try {
    if (!fs.existsSync(TOKENS_FILE)) return [];
    const raw = fs.readFileSync(TOKENS_FILE, "utf8");
    const tokens = JSON.parse(raw || "[]");
    if (!Array.isArray(tokens)) return [];
    return tokens;
  } catch (err) {
    console.error("loadTokens error:", err);
    return [];
  }
}

/**
 * Save tokens array to disk.
 */
export function saveTokens(tokens) {
  try {
    fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2), "utf8");
  } catch (err) {
    console.error("saveTokens error:", err);
  }
}

/**
 * createTokenForUser(userIdentifier)
 * Generate a token entry, persist it, and return the token string.
 * userIdentifier can be an email or id string.
 */
export async function createTokenForUser(userIdentifier) {
  const tokens = loadTokens();
  // create compact token
  const token = uuidv4().replace(/-/g, "");
  const createdAt = Date.now();
  const expiresIn = 60 * 60; // seconds - 1 hour (demo)
  const entry = {
    access_token: token,
    token_type: "bearer",
    expires_in: expiresIn,
    created_at: createdAt,
    client_id: "google_oauth_user",
    user: userIdentifier || "anonymous"
  };
  tokens.push(entry);
  saveTokens(tokens);
  return token;
}

/**
 * verifyAuth(req)
 * Check Authorization header in the request and return the token entry if valid.
 * Returns null if invalid/absent.
 */
export function verifyAuth(req) {
  const auth = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!auth) return null;
  const parts = auth.split(/\s+/);
  if (parts.length !== 2) return null;
  const scheme = parts[0];
  const token = parts[1];
  if (!/^Bearer$/i.test(scheme)) return null;

  const tokens = loadTokens();
  const found = tokens.find(t => t.access_token === token);
  if (!found) return null;

  // check expiry
  const now = Date.now();
  const createdAt = found.created_at || 0;
  const ttlMs = (found.expires_in || 3600) * 1000;
  if (createdAt + ttlMs < now) {
    // expired - remove it (best-effort)
    const remaining = tokens.filter(t => t.access_token !== token);
    saveTokens(remaining);
    return null;
  }

  // ok
  return found;
}

/**
 * revokeToken(tokenString) - optional helper
 */
export function revokeToken(tokenString) {
  if (!tokenString) return false;
  const tokens = loadTokens();
  const filtered = tokens.filter(t => t.access_token !== tokenString);
  saveTokens(filtered);
  return tokens.length !== filtered.length;
}