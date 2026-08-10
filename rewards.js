// rewards.js - client-side logic for Rewards page (localStorage-backed)

const BAL_KEY = 'ca0_balance_v1';
const TX_KEY = 'ca0_tx_v1';
const REDEEM_KEY = 'ca0_redeem_v1';

const defaultItems = [
  { id:'loot_small', title:'Small Lootbox', desc:'Contains random cosmetics or small credits.', cost:50 },
  { id:'hat_mystery', title:'Mystery Hat', desc:'One random hat cosmetic.', cost:250 },
  { id:'vip_day', title:'VIP — 1 day', desc:'VIP perks for 24 hours.', cost:1000 },
  { id:'crate_big', title:'Big Crate', desc:'Higher chance at rare items.', cost:1500 },
  { id:'cash_5', title:'In-game Cash Pack', desc:'5 credits (for testing)', cost:5 },
  { id:'jackpot_ticket', title:'Jackpot Ticket', desc:'Chance at special draws.', cost:200 }
];

// DOM refs
const balanceEl = document.getElementById('rewards-balance');
const btnDeposit = document.getElementById('btn-deposit');
const btnWithdraw = document.getElementById('btn-withdraw');
const itemsGrid = document.getElementById('items-grid');
const itemTpl = document.getElementById('item-tpl');
const modal = document.getElementById('modal');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const txHistoryEl = document.getElementById('tx-history');
const redeemHistoryEl = document.getElementById('redeem-history');
const promoInput = document.getElementById('promo-code');
const applyPromo = document.getElementById('apply-promo');

function getBalance(){ return Number(localStorage.getItem(BAL_KEY) || 200); }
function setBalance(v){ localStorage.setItem(BAL_KEY, String(v)); renderBalance(); }
function pushTx(tx){ const h = JSON.parse(localStorage.getItem(TX_KEY) || '[]'); h.unshift(tx); if(h.length>100) h.pop(); localStorage.setItem(TX_KEY, JSON.stringify(h)); renderTxs(); }
function pushRedeem(r){ const h = JSON.parse(localStorage.getItem(REDEEM_KEY) || '[]'); h.unshift(r); if(h.length>200) h.pop(); localStorage.setItem(REDEEM_KEY, JSON.stringify(h)); renderRedeems(); }

function renderBalance(){ balanceEl.textContent = getBalance(); }

function renderItems(){ itemsGrid.innerHTML = '';
  defaultItems.forEach(it => {
    const node = document.importNode(itemTpl.content, true);
    const card = node.querySelector('.card.item');
    card.querySelector('.title').textContent = it.title;
    card.querySelector('.desc').textContent = it.desc;
    card.querySelector('.price').textContent = it.cost;
    const btn = card.querySelector('button.redeem');
    btn.addEventListener('click', ()=> openRedeemModal(it));
    itemsGrid.appendChild(node);
  });
}

function renderTxs(){ const list = JSON.parse(localStorage.getItem(TX_KEY) || '[]'); txHistoryEl.innerHTML=''; list.slice(0,20).forEach(t=>{ const li = document.createElement('li'); li.textContent = `${t.time} — ${t.type}: ${t.amount} credits`; txHistoryEl.appendChild(li); }); }
function renderRedeems(){ const list = JSON.parse(localStorage.getItem(REDEEM_KEY) || '[]'); redeemHistoryEl.innerHTML=''; list.slice(0,50).forEach(r=>{ const li = document.createElement('li'); li.textContent = `${r.time} — ${r.item} (-${r.cost} credits)`; redeemHistoryEl.appendChild(li); }); }

function openModal(html){ modalBody.innerHTML = html; modal.classList.remove('hidden'); }
function closeModal(){ modal.classList.add('hidden'); }
modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', (e)=>{ if(e.target === modal) closeModal(); });

// Deposit shows instruction to run /pay command and offers copy-to-clipboard
btnDeposit.addEventListener('click', ()=>{
  const html = `
    <h3>Deposit credits</h3>
    <p>To deposit credits from Minecraft to your Ca0 account, run this command in Donut SMP chat and then press <strong>Confirm</strong> to credit your Ca0 balance.</p>
    <div class="cmd">/pay minjoondagreat &lt;amount&gt;</div>
    <div class="modal-actions">
      <input id="deposit-amount" placeholder="Amount" type="number" min="1" />
      <button id="copy-deposit">Copy command</button>
      <button id="confirm-deposit">Confirm credited</button>
    </div>
  `;
  openModal(html);
  document.getElementById('copy-deposit').addEventListener('click', ()=>{
    const v = document.getElementById('deposit-amount').value || '1';
    const cmd = `/pay minjoondagreat ${v}`;
    navigator.clipboard && navigator.clipboard.writeText(cmd);
    alert('Command copied to clipboard: ' + cmd);
  });
  document.getElementById('confirm-deposit').addEventListener('click', ()=>{
    const v = Math.max(1, Number(document.getElementById('deposit-amount').value || 1));
    setBalance(getBalance() + v);
    pushTx({ time:new Date().toLocaleString(), type:'Deposit', amount:v });
    closeModal();
  });
});

// Withdraw shows the same /pay instruction (cash out) but copies a command for the player to run in the server
btnWithdraw.addEventListener('click', ()=>{
  const html = `
    <h3>Withdraw credits</h3>
    <p>To withdraw credits from Ca0 to Minecraft currency, run the following command in Donut SMP chat to pay the recipient. You can copy the command or follow staff procedure.</p>
    <div class="cmd">/pay minjoondagreat &lt;amount&gt;</div>
    <div class="modal-actions">
      <input id="withdraw-amount" placeholder="Amount to withdraw" type="number" min="1" />
      <button id="copy-withdraw">Copy command</button>
      <button id="confirm-withdraw">I have been paid (manual)</button>
    </div>
  `;
  openModal(html);
  document.getElementById('copy-withdraw').addEventListener('click', ()=>{
    const v = document.getElementById('withdraw-amount').value || '1';
    const cmd = `/pay minjoondagreat ${v}`;
    navigator.clipboard && navigator.clipboard.writeText(cmd);
    alert('Copy to clipboard: ' + cmd);
  });
  document.getElementById('confirm-withdraw').addEventListener('click', ()=>{
    const v = Math.max(1, Number(document.getElementById('withdraw-amount').value || 1));
    if(getBalance() < v){ alert('Insufficient balance'); return; }
    setBalance(getBalance() - v);
    pushTx({ time:new Date().toLocaleString(), type:'Withdraw', amount:v });
    closeModal();
  });
});

function openRedeemModal(item){
  const html = `
    <h3>Redeem: ${item.title}</h3>
    <p>${item.desc}</p>
    <p>Cost: <strong>${item.cost}</strong> credits</p>
    <div class="modal-actions">
      <button id="confirm-redeem">Redeem</button>
      <button id="cancel-redeem">Cancel</button>
    </div>
  `;
  openModal(html);
  document.getElementById('cancel-redeem').addEventListener('click', closeModal);
  document.getElementById('confirm-redeem').addEventListener('click', ()=>{
    if(getBalance() < item.cost){ alert('Not enough credits'); return; }
    setBalance(getBalance() - item.cost);
    pushRedeem({ time:new Date().toLocaleString(), item:item.title, cost:item.cost });
    pushTx({ time:new Date().toLocaleString(), type:'Redeem', amount:item.cost });
    alert(`Redeemed ${item.title}. Staff will apply the reward.`);
    closeModal();
  });
}

applyPromo.addEventListener('click', ()=>{
  const code = (promoInput.value || '').trim().toUpperCase();
  if(code === 'FREE50'){ setBalance(getBalance() + 50); pushTx({ time:new Date().toLocaleString(), type:'Promo', amount:50 }); alert('Promo applied: +50 credits'); }
  else alert('Invalid promo');
});

// initialize
if(!localStorage.getItem(BAL_KEY)) localStorage.setItem(BAL_KEY, '200');
renderBalance(); renderItems(); renderTxs(); renderRedeems();

// expose for debugging
console.log('Ca0 Rewards loaded. Use /pay minjoondagreat <amount> to move funds in Donut SMP.');
