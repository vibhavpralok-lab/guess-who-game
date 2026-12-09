let characters = [];
let selected = null, locked = false, myEliminated = {};
let uid = '', role = '', opponentUid = '', connected = false;
let roomRef = null, readyListener = null, chatListener = null, presenceListener = null, presenceRef = null, lobbyListener = null;
const GAME_ROOM = 'shared-match';
const $ = id => document.getElementById(id);
const show = id => { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); if ($(id)) $(id).classList.add('active'); };
const msg = (id, t) => { if ($(id)) $(id).textContent = t; };
function profileCharacter(id) { return characters.find(c => c.id === id) || characters[0]; }
function initials(c) { return c.name.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase(); }
function renderPortrait(el, c, card = false) {
  if (!el || !c) return;
  el.replaceChildren();
  const fallback = () => { const f = document.createElement(card ? 'div' : 'span'); f.className = card ? 'portrait-placeholder' : 'portrait-fallback'; f.textContent = c.imageType === 'anonymous' ? '♙' : initials(c); el.replaceChildren(f); };
  if (!c.imageUrl) return fallback();
  const img = document.createElement('img'); img.src = c.imageUrl; img.alt = c.name; img.loading = 'lazy';
  img.onerror = fallback; el.append(img);
}
function firebaseReady() {
  return window.GUESSWHO_FIREBASE_CONFIG && window.GUESSWHO_FIREBASE_CONFIG.apiKey &&
    !String(window.GUESSWHO_FIREBASE_CONFIG.apiKey).includes('PASTE_');
}
async function connectFirebase() {
  if (!firebaseReady()) throw new Error('Firebase is not configured in firebase-config.js.');
  if (!firebase.apps.length) firebase.initializeApp(window.GUESSWHO_FIREBASE_CONFIG);
  if (!firebase.auth().currentUser) await firebase.auth().signInAnonymously();
  uid = firebase.auth().currentUser.uid;
  return firebase.database();
}
async function enterSharedGame() {
  const db = await connectFirebase();
  roomRef = db.ref('rooms/' + GAME_ROOM);
  const lobbyRef = roomRef.child('lobby');
  // Reclaim abandoned seats so an old anonymous session cannot permanently fill the room.
  const presenceSnap = await roomRef.child('presence').once('value');
  const presence = presenceSnap.val() || {};
  const claim = await lobbyRef.transaction(current => {
    if (!current || !current.hostUid || (current.hostUid !== uid && presence[current.hostUid] === false)) {
      return { hostUid: uid, hostName: 'Player 1', hostProfile: 'c001', guestUid: null, guestName: null, guestProfile: null, status: 'playing' };
    }
    if (current.hostUid === uid || current.guestUid === uid) return current;
    if (!current.guestUid || presence[current.guestUid] === false) {
      return { ...current, guestUid: uid, guestName: 'Player 2', guestProfile: 'c001', status: 'playing' };
    }
    return;
  }, undefined, false);
  if (!claim.committed) throw new Error('Both player slots are currently occupied. Ask the other player to leave the game, then refresh.');
  const lobby = claim.snapshot.val();
  role = lobby.hostUid === uid ? 'host' : 'guest';
  opponentUid = role === 'host' ? lobby.guestUid : lobby.hostUid;

  presenceRef = roomRef.child('presence/' + uid);
  await presenceRef.onDisconnect().set(false);
  await presenceRef.set(true);
  connected = true;
  $('youName').textContent = 'YOU';
  $('opponentName').textContent = 'OPPONENT';
  $('opponentOnline').textContent = opponentUid ? 'CONNECTING' : 'WAITING';
  $('opponentOnline').classList.toggle('offline', !opponentUid);
  $('lockBtn').disabled = true; $('snipeBtn').disabled = true;
  selected = null; locked = false; myEliminated = {};
  $('lockBtn').textContent = 'Lock in character';
  msg('readyStatus', 'Choose one secret character. Your opponent cannot see your pick.');
  renderBoard(); show('game');

  lobbyListener = lobbyRef.on('value', snap => {
    const current = snap.val() || {};
    opponentUid = role === 'host' ? current.guestUid : current.hostUid;
    roomRef.child('presence').once('value').then(presenceSnap => updateOpponentStatus(presenceSnap.val() || {}));
  });
  listenReady(); listenChat(); listenPresence();
}
function updateOpponentStatus(presence) {
  const online = !!(opponentUid && presence[opponentUid]);
  $('opponentOnline').textContent = online ? 'ONLINE' : (opponentUid ? 'OFFLINE' : 'WAITING');
  $('opponentOnline').classList.toggle('offline', !online);
}
function detachListeners() {
  if (readyListener && roomRef) roomRef.child('ready').off('value', readyListener);
  if (chatListener && roomRef) roomRef.child('chat').off('child_added', chatListener);
  if (presenceListener && roomRef) roomRef.child('presence').off('value', presenceListener);
  if (lobbyListener && roomRef) roomRef.child('lobby').off('value', lobbyListener);
  if (presenceRef) presenceRef.onDisconnect().cancel();
  readyListener = chatListener = presenceListener = lobbyListener = null; presenceRef = null;
}
function listenReady() {
  readyListener = roomRef.child('ready').on('value', snap => {
    const ready=snap.val()||{};
    const mine=!!ready[uid];
    const otherReady=!!(opponentUid && ready[opponentUid]);
    if (mine && otherReady) msg('readyStatus','Both secret characters are locked. The match is live!');
    else if (mine) msg('readyStatus','Your character is locked. Waiting for your opponent to lock theirs…');
    else msg('readyStatus',otherReady ? 'Your opponent has locked in. Choose your secret character.' : 'Choose one secret character. Your opponent cannot see your pick.');
  });
}
function listenPresence() {
  presenceListener = roomRef.child('presence').on('value', snap => {
    updateOpponentStatus(snap.val() || {});
  });
}
function listenChat() {
  chatListener = roomRef.child('chat').limitToLast(60).on('child_added', snap => renderChatMessage(snap.key,snap.val()));
}
function renderChatMessage(id,m) {
  const wrap=$('chatMessages'); if (!wrap || !m) return;
  const item=document.createElement('div'); item.className='chat-message'+(m.senderUid===uid?' mine':'');
  const head=document.createElement('b'); head.textContent=m.senderName || 'Player';
  const body=document.createElement('p'); body.textContent=m.text || '';
  item.append(head,body);
  if (m.type==='snipe' && m.senderUid!==uid) {
    const actions=document.createElement('div'); actions.className='chat-actions';
    const yes=document.createElement('button'); yes.textContent='Correct guess'; yes.className='btn btn-gold small';
    const no=document.createElement('button'); no.textContent='Wrong guess'; no.className='btn btn-outline small';
    yes.onclick=()=>sendOutcome(m.senderUid,true,m.text); no.onclick=()=>sendOutcome(m.senderUid,false,m.text);
    actions.append(yes,no); item.append(actions);
  }
  if (m.type==='outcome' && m.targetUid===uid) {
    msg('gameMessage',m.correct?'Your opponent confirmed your guess. You win!':'Your opponent confirmed that your guess was incorrect.');
    $('resultTitle').textContent=m.correct?'VICTORY':'DEFEAT';
    $('resultText').textContent=m.correct?'Your opponent confirmed your final guess.':'Your opponent confirmed that your final guess was wrong.';
    $('wonBtn').hidden=true; $('lostBtn').hidden=true; show('result');
  }
  wrap.append(item); wrap.scrollTop=wrap.scrollHeight;
}
async function sendChat(text,type='chat',extra={}) {
  const value=text.trim(); if (!value) return;
  await roomRef.child('chat').push({senderUid:uid,senderName:role==='host'?'Player 1':'Player 2',text:value,type,createdAt:firebase.database.ServerValue.TIMESTAMP,...extra});
}
async function sendOutcome(targetUid,correct,guessText) {
  await sendChat(correct?'Opponent confirmed the guess.':'Opponent says the guess was incorrect.','outcome',{targetUid,correct});
  msg('gameMessage',correct?'Result confirmed.':'Result recorded.');
}
function renderBoard() {
  const grid=$('characterGrid'); if(!grid)return;
  const search=$('searchCharacters').value.toLowerCase(), franchise=$('franchiseFilter').value;
  const filtered=characters.filter(c=>(!franchise||c.franchise===franchise)&&(!search||(c.name+' '+c.franchise).toLowerCase().includes(search)));
  grid.innerHTML='';
  filtered.forEach(c=>{
    const el=document.createElement('button');
    el.className='character-card'+(!locked&&selected===c.id?' selected':'')+(myEliminated[c.id]?' eliminated':'');
    el.type='button'; el.setAttribute('aria-label',c.name);
    const portrait=document.createElement('div'); renderPortrait(portrait,c,true);
    const info=document.createElement('div'),name=document.createElement('b'),fr=document.createElement('span');
    info.className='character-info';name.textContent=c.name;fr.textContent=c.franchise;info.append(name,fr);el.append(portrait,info);
    el.addEventListener('click',()=>{
      if(!locked){selected=c.id;$('lockBtn').disabled=false;}
      else {myEliminated[c.id]=!myEliminated[c.id];}
      renderBoard();
    });
    grid.append(el);
  });
  $('remainingCount').textContent=characters.filter(c=>!myEliminated[c.id]).length;
}
async function lockPick() {
  if (!connected || !roomRef) {
    const explanation = 'NOT CONNECTED — the live match did not finish connecting. Refresh the page; if this remains, send me the exact message shown here.';
    msg('readyStatus', explanation);
    msg('gameMessage', explanation);
    $('lockBtn').textContent = 'Not connected';
    console.error('Lock blocked: connected=', connected, 'roomRef=', !!roomRef);
    return;
  }
  if (!selected || locked) return;
  const pick = selected;
  $('lockBtn').disabled = true;
  $('lockBtn').textContent = 'Locking…';
  try {
    // Write directly to the two paths that have per-player Firebase permissions.
    await roomRef.child('private/' + uid + '/secretCharacter').set(pick);
    await roomRef.child('ready/' + uid).set(true);
    locked = true;
    $('lockBtn').disabled = true;
    $('lockBtn').textContent = 'Character locked';
    msg('readyStatus', 'CHARACTER LOCKED — waiting for your opponent.');
    msg('gameMessage', 'Your secret character is locked. Your opponent cannot see it. Click cards to eliminate or restore them.');
    $('snipeBtn').disabled = false;
    renderBoard();
  } catch (e) {
    $('lockBtn').disabled = false;
    $('lockBtn').textContent = 'Lock in character';
    const errorText = 'NOT LOCKED — ' + (e && e.code ? e.code + ' — ' : '') + (e && e.message ? e.message : String(e));
    console.error('Character lock failed:', e);
    msg('readyStatus', errorText);
    msg('gameMessage', errorText);
  }
}
async function snipe() {
  const guessId=$('snipeGuessSelect').value;
  if(!locked){msg('gameMessage','Lock in your secret character before using SNIPE.');return;}
  if(!guessId)return;
  const guess=profileCharacter(guessId);
  await sendChat('SNIPE: My final guess is '+guess.name+'. Please confirm whether I got it right.','snipe');
  msg('gameMessage','Your final guess was sent. Waiting for your opponent to confirm.');
}
function finishResult(won) {
  $('resultTitle').textContent=won?'VICTORY':'DEFEAT';
  $('resultText').textContent=won?'Your guess was confirmed by your opponent.':'Your opponent confirmed that your guess was incorrect.';
  $('wonBtn').hidden=true;$('lostBtn').hidden=true;
}
async function leaveRoom() { detachListeners(); show('game'); }
async function init() {
  const response = await fetch('./characters.json?v=20261208-final-images', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load characters.json');
  characters = await response.json();
  characters.forEach(c => {
    const o = document.createElement('option'); o.value = c.id; o.textContent = c.name + ' — ' + c.franchise;
    $('snipeGuessSelect').append(o);
  });
  [...new Set(characters.map(c => c.franchise))].sort().forEach(f => {
    const o = document.createElement('option'); o.value = f; o.textContent = f; $('franchiseFilter').append(o);
  });
  $('lockBtn').onclick = lockPick;
  $('snipeBtn').onclick = snipe;
  $('searchCharacters').oninput = renderBoard;
  $('franchiseFilter').onchange = renderBoard;
  $('resetBoard').onclick = () => { myEliminated = {}; renderBoard(); msg('gameMessage', 'Your board has been reset.'); };
  $('sendChatBtn').onclick = () => { const v = $('chatInput').value; sendChat(v).then(() => $('chatInput').value = '').catch(e => msg('gameMessage', e.message)); };
  $('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('sendChatBtn').click(); });
  $('wonBtn').hidden = true; $('lostBtn').hidden = true;
  $('playAgain').textContent = 'Back to board';
  $('playAgain').onclick = () => show('game');
  renderBoard();
  await enterSharedGame();
}
init().catch(err => {
  connected = false;
  console.error(err);
  $('lockBtn').disabled = true;
  $('snipeBtn').disabled = true;
  const connectionError = 'LIVE MATCH CONNECTION FAILED — ' + (err.message || 'Refresh and try again.');
  msg('readyStatus', connectionError);
  msg('gameMessage', connectionError);
});
