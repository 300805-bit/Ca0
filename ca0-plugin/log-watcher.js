// log-watcher.js - tails a server log and notifies the backend when /pay minjoondagreat is seen
// Usage: node log-watcher.js --log /path/to/log.txt

require('dotenv').config();
const fs = require('fs');
const readline = require('readline');
const axios = require('axios');
const argv = require('minimist')(process.argv.slice(2));

const LOG = argv.log || process.env.MC_LOG_PATH;
const API_URL = process.env.CA0_API_URL || 'http://localhost:3000/api/plugin/transfer';
const API_KEY = process.env.API_KEY || 'change-me';

if(!LOG){ console.error('Please specify --log <path> or set MC_LOG_PATH'); process.exit(1); }

console.log('Tailing', LOG);

let fileSize = fs.statSync(LOG).size;

fs.watchFile(LOG, { interval: 1000 }, async (curr, prev) => {
  if(curr.size > fileSize){
    const stream = fs.createReadStream(LOG, { start: fileSize, end: curr.size });
    const rl = readline.createInterface({ input: stream });
    for await (const line of rl){
      // crude pattern: player paid minjoondagreat <amount>
      const m = line.match(/(\w+) paid minjoondagreat (\d+)/i) || line.match(/(\w+) -> minjoondagreat: (\d+)/i);
      if(m){
        const player = m[1];
        const amount = Number(m[2]);
        console.log('Detected pay:', player, amount);
        try{
          await axios.post(API_URL, { minecraftId: player, amount }, { headers: { 'x-api-key': API_KEY } });
          console.log('Notified API');
        }catch(err){ console.error('API error', err.message); }
      }
    }
    fileSize = curr.size;
  }
});
