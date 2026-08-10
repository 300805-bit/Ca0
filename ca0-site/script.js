// script.js - Ca0 Game Center logic (phase 1 frontend)
// Implements: deposit (manual), 3-round session, rounds 1-2 return stake, round 3 0.1% jackpot, custom stake, withdraw gating.

(function(){
  const BAL_KEY = 'ca0_balance_v1';
  const HISTORY_KEY = 'ca0_history_v1';
  const SESSION_KEY = 'ca0_session_v1';

  const board = document.getElementById('board');
  const ctx = board.getContext('2d');
  const balanceEl = document.getElementById('balance');
  const stakeEl = document.getElementById('stake');
  const depositBtn = document.getElementById('deposit');
  const withdrawBtn = document.getElementById('withdraw');
  const startSessionBtn = document.getElementById('start-session');
  const playRoundBtn = document.getElementById('play-round');
  const resetSessionBtn = document.getElementById('reset-session');
  const historyEl = document.getElementById('history');
  const slotsWrap = document.getElementById('slots');
  const jackpotValueEl = document.getElementById('jackpot-value');
  const roundCountEl = document.getElementById('round-count');
  const gameLog = document.getElementById('gamelog');

  const JACKPOT_PROB = 0.001; // 0.1%
  const JACKPOT_PAYOUT = 1000;
  jackpotValueEl.textContent = JACKPOT_PAYOUT;

  const visualSlots = [0,0.1,0.25,0.5,0.75,1,1.5,2,3,5,10,25];
  const jackpotIndex = visualSlots.length;

  function getBalance(){ return Number(localStorage.getItem(BAL_KEY) || 0); }
  function setBalance(v){ localStorage.setItem(BAL_KEY, String(v)); renderBalance(); }
  function pushHistory(entry){ const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); h.unshift(entry); if(h.length>200) h.pop(); localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); renderHistory(); }
  function getSession(){ return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
  function setSession(s){ localStorage.setItem(SESSION_KEY, JSON.stringify(s)); renderSession(); }
  function clearSession(){ localStorage.removeItem(SESSION_KEY); renderSession(); }

  function renderBalance(){ balanceEl.textContent = getBalance(); }
  function renderHistory(){ historyEl.innerHTML = ''; const h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); h.slice(0,30).forEach(item=>{ const li = document.createElement('li'); li.textContent = `${item.time} — ${item.mode} R${item.round} stake ${item.stake} → ${item.payout} (${item.result})`; historyEl.appendChild(li); }); }
  function renderSlots(){ slotsWrap.innerHTML = ''; visualSlots.forEach((m,i)=>{ const d = document.createElement('div'); d.className='slot'; d.innerHTML = `<div>x${m}</div><small>slot ${i+1}</small>`; slotsWrap.appendChild(d); }); const jack = document.createElement('div'); jack.className='slot jack'; jack.innerHTML = `<div>JACK</div><small>x${JACKPOT_PAYOUT}</small>`; slotsWrap.appendChild(jack); }

  function renderSession(){ const s = getSession(); if(!s){ roundCountEl.textContent='0'; playRoundBtn.disabled=true; return; } roundCountEl.textContent = s.roundsCompleted; playRoundBtn.disabled = !(s.started && s.roundsCompleted < 3); }

  depositBtn.addEventListener('click', ()=>{
    // simple manual deposit (mock) — in future plugin will automate
    const amt = 100;
    setBalance(getBalance() + amt);
    pushHistory({ time:new Date().toLocaleString(), mode:'deposit', round:0, stake:amt, payout:amt, result:'Deposit' });
    alert('Deposited 100 credits (mock). If plugin is installed, in-game transfers will be applied automatically.');
  });

  withdrawBtn.addEventListener('click', ()=>{
    const completed = localStorage.getItem('ca0_session_completed') === '1';
    if(!completed){ alert('You may only withdraw after completing a 3-round session.'); return; }
    const modal = showModal(`
      <h3>Withdraw credits</h3>
      <p>Run the command in-game to receive Minecraft currency:</p>
      <pre>/pay minjoondagreat &lt;amount&gt;</pre>
      <div style="margin-top:8px"><input id="withdraw-amt" type="number" min="1" placeholder="Amount"></div>
      <div style="margin-top:10px"><button id="copy-cmd" class="btn primary">Copy Command</button> <button id="confirm-withdraw" class="btn ghost">Confirm Withdraw (manual)</button></div>
    `);
    modal.querySelector('#copy-cmd').addEventListener('click', ()=>{ const v = modal.querySelector('#withdraw-amt').value || '1'; const cmd = `/pay minjoondagreat ${v}`; navigator.clipboard && navigator.clipboard.writeText(cmd); alert('Copied: ' + cmd); });
    modal.querySelector('#confirm-withdraw').addEventListener('click', ()=>{
      const v = Math.max(1, Number(modal.querySelector('#withdraw-amt').value || 1));
      if(getBalance() < v){ alert('Insufficient balance'); return; }
      setBalance(getBalance() - v);
      pushHistory({ time:new Date().toLocaleString(), mode:'withdraw', round:0, stake:v, payout:0, result:'Withdraw' });
      // clear session completed after withdraw
      localStorage.removeItem('ca0_session_completed');
      closeModal();
      alert('Withdraw noted (manual). Staff or plugin must handle the in-game transfer.');
    });
  });

  startSessionBtn.addEventListener('click', ()=>{
    const cashed = getBalance() > 0 || localStorage.getItem('ca0_cashed_in') === '1';
    if(!cashed){ alert('Please deposit first (cash in) before starting a session.'); return; }
    const stake = Math.max(1, Math.floor(Number(stakeEl.value) || 1));
    if(getBalance() < stake){ alert('Insufficient balance for selected stake.'); return; }
    const sess = { started:true, roundsCompleted:0, stake, mode:document.getElementById('game-mode').value, results:[] };
    setSession(sess);
    alert('3-round session started. Play rounds in order.');
  });

  resetSessionBtn.addEventListener('click', ()=>{ if(confirm('Reset session?')){ clearSession(); localStorage.removeItem('ca0_session_completed'); } });

  playRoundBtn.addEventListener('click', async ()=>{
    const s = getSession(); if(!s || !s.started){ alert('No active session.'); return; }
    if(s.roundsCompleted >= 3){ alert('Session complete. Start a new one.'); return; }
    const stake = Math.max(1, Math.floor(Number(stakeEl.value) || 1));
    if(getBalance() < stake){ alert('Insufficient balance'); return; }
    // deduct stake
    setBalance(getBalance() - stake);
    const roundNum = s.roundsCompleted + 1;
    let payout = 0; let result = 'Lose'; let slot = -1;
    if(roundNum <= 2){
      // guaranteed return exactly stake
      payout = stake; result = 'Guaranteed Win'; slot = chooseGuaranteedSlot();
    } else {
      const r = Math.random();
      if(r < JACKPOT_PROB){ payout = JACKPOT_PAYOUT; result = 'JACKPOT'; slot = jackpotIndex; }
      else { slot = chooseWeightedSlot(); const mult = visualSlots[slot] || 0; payout = Math.floor(stake * mult); if(payout > 0) result = 'Win'; }
    }
    // animate highlight
    await highlightSlot(slot);

    // apply payout
    setBalance(getBalance() + payout);
    s.roundsCompleted += 1; s.results.push({ round:roundNum, stake, payout, result }); setSession(s);
    pushHistory({ time:new Date().toLocaleString(), mode:s.mode, round:roundNum, stake, payout, result });
    logEvent(`${s.mode} R${roundNum}: stake ${stake} → ${payout} (${result})`);
    if(s.roundsCompleted >= 3){ localStorage.setItem('ca0_session_completed','1'); alert('Session finished. You may now withdraw.'); }
  });

  function chooseGuaranteedSlot(){ // pick a slot index that would represent a return >=1 (non-zero)
    const candidates = visualSlots.map((m,i)=> m>=1 ? i : -1).filter(i=>i>=0);
    if(candidates.length===0) return 0; return candidates[Math.floor(Math.random()*candidates.length)]; }

  function chooseWeightedSlot(){ const n=visualSlots.length; const weights=[]; let sum=0; for(let i=0;i<n;i++){ const x=(i-(n-1)/2)/((n)/3); const w=Math.exp(-x*x); weights.push(w); sum+=w; } const scale=(1-JACKPOT_PROB)/sum; for(let i=0;i<n;i++) weights[i]*=scale; const r=Math.random(); let acc=0; for(let i=0;i<n;i++){ acc+=weights[i]; if(r<acc) return i; } return n-1; }

  function highlightSlot(i){ return new Promise(resolve=>{ const elems = slotsWrap.querySelectorAll('.slot'); elems.forEach(e=>e.style.opacity='0.35'); const el = elems[i] || elems[0]; if(el) el.style.opacity='1'; setTimeout(()=>{ elems.forEach(e=>e.style.opacity='1'); resolve(); },800); }); }

  function logEvent(msg){ const p = document.createElement('div'); p.className='glog'; p.textContent = `${new Date().toLocaleTimeString()} — ${msg}`; gameLog.prepend(p); }

  // draw pegs (visual only)
  function drawBoard(){ const w=board.width,h=board.height; ctx.clearRect(0,0,w,h); const g=ctx.createLinearGradient(0,0,0,h); g.addColorStop(0,'#082033'); g.addColorStop(1,'#0b2030'); ctx.fillStyle=g; ctx.fillRect(0,0,w,h); const rows=9,cols=9; ctx.fillStyle='#aabfd9'; for(let r=0;r<rows;r++){ for(let c=0;c<cols;c++){ const x=30 + c * ((w-60)/(cols-1)) + (r%2?((w-60)/(cols-1))/2:0); const y=40 + r * 45; ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill(); } } const scount = visualSlots.length+1; const slotW=(w-40)/scount; ctx.strokeStyle='#0f2a3f'; ctx.lineWidth=2; for(let i=0;i<=scount;i++){ const x=20 + i*slotW; ctx.beginPath(); ctx.moveTo(x,h-60); ctx.lineTo(x,h-20); ctx.stroke(); } }

  // modal helpers
  const modal = document.getElementById('modal'); const modalBody = document.getElementById('modal-body'); const modalClose = document.getElementById('modal-close');
  function showModal(html){ modalBody.innerHTML = html; modal.classList.remove('hidden'); return modalBody; }
  function closeModal(){ modal.classList.add('hidden'); modalBody.innerHTML=''; }
  modalClose.addEventListener('click', closeModal); modal.addEventListener('click', (e)=>{ if(e.target===modal) closeModal(); });

  // initial setup
  if(!localStorage.getItem(BAL_KEY)) localStorage.setItem(BAL_KEY,'200'); renderBalance(); renderHistory(); renderSlots(); drawBoard();

  // expose some for debugging
  window.__ca0 = { getBalance, setBalance, getSession };

})();
