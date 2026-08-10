// script.js - Plinko logic for Ca0Gambling
// Simple local-credit Plinko with 0.1% jackpot chance

const BAL_KEY = 'ca0_balance_v1';
const HISTORY_KEY = 'ca0_history_v1';

const canvas = document.getElementById('plinko');
const ctx = canvas.getContext('2d');
const balanceEl = document.getElementById('balance');
const stakeEl = document.getElementById('stake');
const depositBtn = document.getElementById('deposit');
const playBtn = document.getElementById('play');
const historyEl = document.getElementById('history');
const slotsWrap = document.getElementById('slots');
const jackpotPayoutEl = document.getElementById('jackpot-payout');

// Configurable parameters
const JACKPOT_PROB = 0.001; // 0.1%
const JACKPOT_PAYOUT = 1000; // credits awarded on jackpot
jackpotPayoutEl.textContent = JACKPOT_PAYOUT;

// Slot multipliers (non-jackpot slots). We'll have 13 visual slots; one special jackpot slot appended at right.
const visualSlots = [0,0.1,0.25,0.5,0.75,1,1.5,2,3,5,10,25,50]; // 13 slots
const jackpotSlotIndex = visualSlots.length; // last index is jackpot

// Build slots UI
function renderSlots(){
  slotsWrap.innerHTML = '';
  visualSlots.forEach((m,i)=>{
    const s = document.createElement('div');
    s.className = 'slot';
    s.innerHTML = `${i+1}<br><strong>x${m}</strong>`;
    slotsWrap.appendChild(s);
  });
  const jack = document.createElement('div');
  jack.className = 'slot jack';
  jack.innerHTML = `JACK<br><strong>x${JACKPOT_PAYOUT}</strong>`;
  slotsWrap.appendChild(jack);
}
renderSlots();

// Balance & history helpers
function getBalance(){ return Number(localStorage.getItem(BAL_KEY) || 0); }
function setBalance(v){ localStorage.setItem(BAL_KEY, String(v)); updateUI(); }
function pushHistory(entry){
  const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  h.unshift(entry);
  if(h.length>100) h.pop();
  localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
  renderHistory();
}
function renderHistory(){
  const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  historyEl.innerHTML = '';
  h.forEach(item=>{
    const li = document.createElement('li');
    li.textContent = `${item.time} — Stake ${item.stake} → ${item.result} (${item.payout} credits)`;
    historyEl.appendChild(li);
  });
}

function updateUI(){
  balanceEl.textContent = getBalance();
}

// Deposit button (mock) — adds credits to local balance
depositBtn.addEventListener('click', ()=>{
  const cur = getBalance();
  setBalance(cur + 100);
});

// Weighted random for non-jackpot slots (we keep jackpot separately)
function chooseSlotWeighted(){
  // For non-jackpot, distribute probability in a bell shape centered
  const n = visualSlots.length;
  const weights = [];
  let sum = 0;
  for(let i=0;i<n;i++){
    // gaussian-ish weight centered at middle
    const x = (i - (n-1)/2) / ((n)/3);
    const w = Math.exp(-x*x);
    weights.push(w);
    sum += w;
  }
  // normalize to (1 - JACKPOT_PROB)
  const scale = (1 - JACKPOT_PROB) / sum;
  for(let i=0;i<n;i++) weights[i] *= scale;
  // pick
  const r = Math.random();
  let acc = 0;
  for(let i=0;i<n;i++){
    acc += weights[i];
    if(r < acc) return i; 
  }
  return n-1;
}

// Main play logic
playBtn.addEventListener('click', async ()=>{
  const stake = Math.max(1, Math.floor(Number(stakeEl.value) || 1));
  let bal = getBalance();
  if(bal < stake){ alert('Not enough credits — deposit or lower your stake.'); return; }
  setBalance(bal - stake);

  // Decide outcome
  const r = Math.random();
  let payout = 0;
  let slotIndex = -1;
  let resultText = 'Lose';
  if(r < JACKPOT_PROB){
    // Jackpot
    payout = JACKPOT_PAYOUT;
    slotIndex = jackpotSlotIndex;
    resultText = 'JACKPOT';
  } else {
    slotIndex = chooseSlotWeighted();
    const mult = visualSlots[slotIndex];
    payout = Math.floor(stake * mult);
    if(payout > 0) resultText = 'Win';
  }

  // Animate the drop (simple simulation)
  await animateDrop(slotIndex);

  // Apply payout
  setBalance(getBalance() + payout);

  const entry = { time: new Date().toLocaleString(), stake, payout, result: resultText };
  pushHistory(entry);
});

// Simple drop animation that highlights final slot
function animateDrop(slotIndex){
  return new Promise(resolve=>{
    // flash slots to indicate falling
    const elems = slotsWrap.querySelectorAll('.slot');
    elems.forEach(e=>e.style.opacity = '0.35');
    const highlight = () => {
      elems.forEach(e=>e.classList.remove('hit'));
      const el = elems[slotIndex];
      if(el){
        el.style.opacity = '1';
        el.classList.add('hit');
      }
    }
    highlight();
    // simple delay to simulate animation
    setTimeout(()=>{
      // pulse effect
      const el = elems[slotIndex];
      if(el){ el.animate([{transform:'scale(1)'},{transform:'scale(1.08)'}],{duration:500,iterations:1}); }
      // restore
      setTimeout(()=>{ elems.forEach(e=>e.style.opacity='1'); resolve(); }, 600);
    }, 800);
  });
}

// Init
if(!localStorage.getItem(BAL_KEY)) localStorage.setItem(BAL_KEY, '200'); // starter balance
updateUI(); renderHistory();

// Draw static pegs in canvas to look like a plinko board (visual only)
function drawBoard(){
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  // background gradient
  const g = ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#082033'); g.addColorStop(1,'#0b2030');
  ctx.fillStyle = g; ctx.fillRect(0,0,w,h);

  // draw pegs in rows
  const rows = 9; const cols = 9;
  ctx.fillStyle = '#aabfd9';
  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      const x = 30 + c * ((w-60)/(cols-1)) + (r%2?((w-60)/(cols-1))/2:0);
      const y = 40 + r * 45;
      ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
    }
  }

  // bottom slots separators
  const slotCount = visualSlots.length + 1;
  const slotW = (w-40)/slotCount;
  ctx.strokeStyle = '#0f2a3f'; ctx.lineWidth=2;
  for(let i=0;i<=slotCount;i++){
    const x = 20 + i*slotW;
    ctx.beginPath(); ctx.moveTo(x,h-60); ctx.lineTo(x,h-20); ctx.stroke();
  }
}

drawBoard();

// Expose a simple provably-fair display (local only)
console.log('Ca0 Plinko loaded. Jackpot chance:', JACKPOT_PROB);
