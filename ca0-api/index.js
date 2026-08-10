// index.js - Minimal Express API for Ca0 (SQLite)
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const Database = require('better-sqlite3');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || 'change-me';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'ca0.sqlite');

// ensure data directory
const fs = require('fs');
const dataDir = path.dirname(DB_PATH);
if(!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(DB_PATH);
// Initialize tables
db.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  minecraft_id TEXT UNIQUE,
  balance INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  type TEXT,
  amount INTEGER,
  meta TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  data TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS verify_codes (
  id TEXT PRIMARY KEY,
  minecraft_id TEXT,
  code TEXT,
  expires_at TIMESTAMP
);
`);

const app = express();
app.use(bodyParser.json());

// Helpers
function findOrCreateAccount(minecraftId){
  const row = db.prepare('SELECT * FROM accounts WHERE minecraft_id = ?').get(minecraftId);
  if(row) return row;
  const id = uuidv4();
  db.prepare('INSERT INTO accounts(id,minecraft_id,balance) VALUES(?,?,0)').run(id, minecraftId);
  return db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
}

// Plugin webhook to credit accounts when plugin detects /pay minjoondagreat
app.post('/api/plugin/transfer', (req,res)=>{
  const key = req.header('x-api-key');
  if(!key || key !== API_KEY) return res.status(401).json({ error:'invalid api key' });
  const { minecraftId, amount } = req.body;
  if(!minecraftId || typeof amount !== 'number') return res.status(400).json({ error:'missing fields' });
  const acc = findOrCreateAccount(minecraftId);
  const newBal = acc.balance + Math.floor(amount);
  db.prepare('UPDATE accounts SET balance = ? WHERE id = ?').run(newBal, acc.id);
  const tid = uuidv4();
  db.prepare('INSERT INTO transactions(id,account_id,type,amount,meta) VALUES(?,?,?,?,?)')
    .run(tid, acc.id, 'deposit', Math.floor(amount), JSON.stringify({ via:'plugin' }));
  return res.json({ success:true, balance:newBal });
});

// Request a verification code that the player will say in-game to prove ownership
app.post('/api/verify/request', (req,res)=>{
  const { minecraftId } = req.body;
  if(!minecraftId) return res.status(400).json({ error:'missing minecraftId' });
  const code = Math.floor(100000 + Math.random()*899999).toString();
  const id = uuidv4();
  const expires = new Date(Date.now()+10*60*1000).toISOString();
  db.prepare('INSERT INTO verify_codes(id,minecraft_id,code,expires_at) VALUES(?,?,?,?)').run(id,minecraftId,code,expires);
  // The user should run a command in-game to display the code in chat / verify
  return res.json({ success:true, code, expires });
});

// Confirm: the server operator should check that the player posted the code in chat (or the plugin can verify automatically)
app.post('/api/verify/confirm', (req,res)=>{
  const { minecraftId, code } = req.body;
  if(!minecraftId || !code) return res.status(400).json({ error:'missing fields' });
  const row = db.prepare('SELECT * FROM verify_codes WHERE minecraft_id = ? AND code = ? ORDER BY expires_at DESC').get(minecraftId, code);
  if(!row) return res.status(404).json({ error:'code not found' });
  if(new Date(row.expires_at) < new Date()) return res.status(400).json({ error:'code expired' });
  // link or find account
  const acc = findOrCreateAccount(minecraftId);
  // delete used code
  db.prepare('DELETE FROM verify_codes WHERE id = ?').run(row.id);
  return res.json({ success:true, account:acc });
});

// Get account by minecraft id
app.get('/api/account/:minecraftId', (req,res)=>{
  const { minecraftId } = req.params;
  const acc = db.prepare('SELECT * FROM accounts WHERE minecraft_id = ?').get(minecraftId);
  if(!acc) return res.status(404).json({ error:'not found' });
  const txs = db.prepare('SELECT * FROM transactions WHERE account_id = ? ORDER BY created_at DESC LIMIT 200').all(acc.id);
  return res.json({ account:acc, transactions:txs });
});

// Admin: list recent transactions (in production protect it with real auth)
app.get('/api/admin/transactions', (req,res)=>{
  const key = req.header('x-api-key');
  if(!key || key !== API_KEY) return res.status(401).json({ error:'invalid api key' });
  const txs = db.prepare('SELECT * FROM transactions ORDER BY created_at DESC LIMIT 500').all();
  return res.json({ txs });
});

app.listen(PORT, ()=>{ console.log('Ca0 API running on port', PORT, 'DB:', DB_PATH); });
