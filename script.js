// script.js - Plinko & Chicken Cross session logic
// Implements 3-round sessions where rounds 1-2 are guaranteed wins and round 3 has 0.1% jackpot chance.

const BAL_KEY = 'ca0_balance_v1';
const HISTORY_KEY = 'ca0_history_v1';
const SESSION_KEY = 'ca0_session_v1';

const canvas = document.getElementById('plinko');
const ctx = canvas.getContext('2d');
const balanceEl = document.getElementById('balance');
const stakeEl = document.getElementById('stake');
const depositBtn = document.getElementById('deposit');
const startSessionBtn = document.getElementById('start-session');
const playRoundBtn = document.getElementById('play-round');
const resetSessionBtn = document.getElementById('reset-session');
const historyEl = document.getElementById('history');
const slotsWrap = document.getElementById('slots');
const jackpotPayoutEl = document.getElementById('jackpot-payout');
const roundCountEl = document.getElementById('round-count');
const gameModeSelect = document.getElementById('game-mode');

// Config
const JACKPOT_PROB = 0.001; // 0.1% on round 3
const JACKPOT_PAYOUT = 1000; // jackpot credits
jackpotPayoutEl.textContent = JACKPOT_PAYOUT;
const visualSlots = [0,0.1,0.25,0.5,0.75,1,1.5,2,3,5,10,25,50];
const jackpotSlotIndex = visualSlots.length;

function getBalance(){ return Number(localStorage.getItem(BAL_KEY) || 0); }
function setBalance(v){ localStorage.setItem(BAL_KEY, String(v)); updateUI(); }

function getSession(){ return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
function setSession(s){ localStorage.setItem(SESSION_KEY, JSON.stringify(s)); renderSession(); }
function clearSession(){ localStorage.removeItem(SESSION_KEY); renderSession(); }

function pushHistory(entry){ const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); h.unshift(entry); if(h.length>200) h.pop(); localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); renderHistory(); }

// UI
function updateUI(){ balanceEl.textContent = getBalance(); renderSession(); }
function renderHistory(){ historyEl.innerHTML = ''; const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); h.slice(0,50).forEach(item=>{ const li = document.createElement('li'); li.textContent = `${item.time} — ${item.mode} R${item.round} stake ${item.stake} → ${item.payout} (${item.result})`; historyEl.appendChild(li); }); }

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

function renderSession(){
  const sess = getSession();
  if(!sess){
    roundCountEl.textContent = '0';
    playRoundBtn.disabled = true;
    return;
  }
  roundCountEl.textContent = String(sess.roundsCompleted);
  // enable play if session started and not yet completed 3 rounds
  playRoundBtn.disabled = !(sess.started && sess.roundsCompleted < 3);
}

// Deposit: mark cashed_in flag and credit balance
depositBtn.addEventListener('click', ()=>{
  const prev = getBalance();
  setBalance(prev + 100);
  localStorage.setItem('ca0_cashed_in', '1');
  alert('Deposited 100 credits (mock). You are now cashed in.');
});

// Start session: requires cashed_in and balance >= stake for at least the first round
startSessionBtn.addEventListener('click', ()=>{
  const cashed = localStorage.getItem('ca0_cashed_in') === '1';
  if(!cashed){ alert('You must cash in first (use Deposit) before starting a session.'); return; }
  const stake = Math.max(1, Math.floor(Number(stakeEl.value) || 1));
  if(getBalance() < stake){ alert('Insufficient balance for the selected stake.'); return; }
  // initialize session
  const sess = { started:true, roundsCompleted:0, stake, mode:gameModeSelect.value, results:[] };
  setSession(sess);
  alert('Session started. Play the three rounds using Play Next Round.');
});

// Reset session
resetSessionBtn.addEventListener('click', ()=>{
  if(confirm('Reset current session?')){ clearSession(); }
});

// Weighted random for non-jackpot slots
function chooseSlotWeighted(){
  const n = visualSlots.length;
  const weights = [];
  let sum = 0;
  for(let i=0;i<n;i++){
    const x = (i - (n-1)/2) / ((n)/3);
    const w = Math.exp(-x*x);
    weights.push(w);
    sum += w;
  }
  const scale = (1 - JACKPOT_PROB) / sum;
  for(let i=0;i<n;i++) weights[i] *= scale;
  const r = Math.random();
  let acc = 0;
  for(let i=0;i<n;i++){
    acc += weights[i];
    if(r < acc) return i;
  }
  return n-1;
}

// Ensure guaranteed win slot for rounds 1-2 (choose slot with multiplier >=1)
function chooseGuaranteedWinSlot(){
  const winIndexes = visualSlots.map((m,i)=> m >= 1 ? i : -1).filter(i=>i>=0);
  if(winIndexes.length === 0) return Math.floor(visualSlots.length/2);
  return winIndexes[Math.floor(Math.random()*winIndexes.length)];
}

// Play next round
playRoundBtn.addEventListener('click', async ()=>{
  const sess = getSession();
  if(!sess || !sess.started){ alert('No active session. Start a 3-round session first.'); return; }
  if(sess.roundsCompleted >= 3){ alert('Session already completed. Start a new session.'); return; }
  const stake = Math.max(1, Math.floor(Number(stakeEl.value) || 1));
  if(getBalance() < stake){ alert('Insufficient balance to play this round.'); return; }

  // Deduct stake at round start
  setBalance(getBalance() - stake);

  const roundNumber = sess.roundsCompleted + 1;
  let payout = 0;
  let slotIndex = -1;
  let resultText = 'Lose';

  if(roundNumber <= 2){
    // guaranteed win: choose a multiplier >=1
    slotIndex = chooseGuaranteedWinSlot();
    const mult = visualSlots[slotIndex];
    payout = Math.max(1, Math.floor(stake * mult));
    resultText = 'Win (guaranteed)';
  } else {
    // Round 3: jackpot possibility
    const r = Math.random();
    if(r < JACKPOT_PROB){
      payout = JACKPOT_PAYOUT;
      slotIndex = jackpotSlotIndex;
      resultText = 'JACKPOT';
    } else {
      // weighted non-jack
      slotIndex = chooseSlotWeighted();
      const mult = visualSlots[slotIndex];
      payout = Math.floor(stake * mult);
      if(payout > 0) resultText = 'Win';
    }
  }

  // simulate animation (highlight slot)
  await animateDrop(slotIndex);

  // apply payout
  setBalance(getBalance() + payout);

  // record
  sess.roundsCompleted += 1;
  sess.results.push({ round: roundNumber, stake, payout, result: resultText, slot: slotIndex });
  setSession(sess);

  pushHistory({ time: new Date().toLocaleString(), mode: sess.mode, round: roundNumber, stake, payout, result: resultText });

  // If session completed, mark flag allowing cashout
  if(sess.roundsCompleted >= 3){
    localStorage.setItem('ca0_session_completed', '1');
    alert('Session completed. You may now cash out (Withdraw) from Rewards.');
  }
});

// Simple drop animation that highlights final slot
function animateDrop(slotIndex){
  return new Promise(resolve=>{
    const elems = slotsWrap.querySelectorAll('.slot');
    elems.forEach(e=>e.style.opacity = '0.35');
    const el = elems[slotIndex];
    if(el){ el.style.opacity = '1'; el.classList.add('hit'); }
    setTimeout(()=>{ elems.forEach(e=>{ e.style.opacity = '1'; e.classList.remove('hit'); }); resolve(); }, 900);
  });
}

// Draw board
function drawBoard(){
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  const g = ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#082033'); g.addColorStop(1,'#0b2030');
  ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
  const rows = 9; const cols = 9;
  ctx.fillStyle = '#aabfd9';
  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      const x = 30 + c * ((w-60)/(cols-1)) + (r%2?((w-60)/(cols-1))/2:0);
      const y = 40 + r * 45;
      ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
    }
  }
  const slotCount = visualSlots.length + 1;
  const slotW = (w-40)/slotCount;
  ctx.strokeStyle = '#0f2a3f'; ctx.lineWidth=2;
  for(let i=0;i<=slotCount;i++){
    const x = 20 + i*slotW;
    ctx.beginPath(); ctx.moveTo(x,h-60); ctx.lineTo(x,h-20); ctx.stroke();
  }
}

// init
renderSlots();
if(!localStorage.getItem(BAL_KEY)) localStorage.setItem(BAL_KEY,'0');
updateUI(); renderHistory(); drawBoard();

console.log('Game center loaded. Sessions require cash-in and are 3 rounds. Round 3 jackpot = 0.1%');
