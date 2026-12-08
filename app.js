let characters = [];
let selected = null, locked = false, myEliminated = {};
let playerName = '', profileCharacterId = 'c001', roomCode = '', uid = '', role = '', opponentUid = '';
let roomRef = null, lobbyListener = null, readyListener = null, chatListener = null, presenceListener = null, presenceRef = null;
const $ = id => document.getElementById(id);
const show = id => { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); $(id).classList.add('active'); };
const msg = (id, t) => { if ($(id)) $(id).textContent = t; };
const cleanName = s => s.trim().slice(0, 20);
function profileCharacter(id) { return characters.find(c => c.id === id) || characters[0]; }
function initials(c) { return c.name.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase(); }
function renderPortrait(el, c, card = false) {
  if (!el || !c) return;
  el.replaceChildren();
  if (c.imageType === 'anonymous') { const icon = document.createElement('span'); icon.textContent = '♙'; el.append(icon); return; }
  const fallback = () => { const f = document.createElement(card ? 'div' : 'span'); f.className = card ? 'portrait-placeholder' : 'portrait-fallback'; f.textContent = initials(c); el.replaceChildren(f); };
  if (!c.imageUrl) return fallback();
  const img = document.createElement('img'); img.src = c.imageUrl; img.alt = c.name; img.loading = 'lazy';
  img.onerror = fallback; el.append(img);
}
function setPortrait(elId, c) { const el = $(elId); if (el && c) { renderPortrait(el, c); el.title = c.name; } }
function fillPicker(id, selectedId) {
  const sel = $(id); characters.forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = `${c.name} — ${c.franchise}`; sel.append(o); }); sel.value = selectedId;
}
function updateProfiles() { profileCharacterId = $('profileCharacter').value; setPortrait('profilePreview', profileCharacter(profileCharacterId)); }
function validSetup() {
  playerName = cleanName($('playerName').value);
  if (!playerName) { msg('homeMessage', 'Enter your name first.'); return false; }
  profileCharacterId = $('profileCharacter').value;
  return true;
}
function firebaseReady() {
  return window.GUESSWHO_FIREBASE_CONFIG && window.GUESSWHO_FIREBASE_CONFIG.apiKey &&
    !String(window.GUESSWHO_FIREBASE_CONFIG.apiKey).includes('PASTE_');
}
async function connectFirebase() {
  if (!firebaseReady()) throw new Error('Firebase is not configured yet. Follow the Firebase setup in README.md, then add your project settings to firebase-config.js.');
  if (!firebase.apps.length) firebase.initializeApp(window.GUESSWHO_FIREBASE_CONFIG);
  if (!firebase.auth().currentUser) await firebase.auth().signInAnonymously();
  uid = firebase.auth().currentUser.uid;
  return firebase.database();
}
function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = ''; for (let i=0;i<6;i++) out += chars[Math.floor(Math.random()*chars.length)];
  return out;
}
function detachListeners() {
  if (lobbyListener && roomRef) roomRef.child('lobby').off('value', lobbyListener);
  if (readyListener && roomRef) roomRef.child('ready').off('value', readyListener);
  if (chatListener && roomRef) roomRef.child('chat').off('child_added', chatListener);
  if (presenceListener && roomRef) roomRef.child('presence').off('value', presenceListener);
  if (presenceRef) presenceRef.onDisconnect().cancel();
  lobbyListener = readyListener = chatListener = presenceListener = null; presenceRef = null;
}
async function startMatchmaking() {
  if (!validSetup()) return;
  try {
    const db = await connectFirebase();
    msg('homeMessage', 'Connecting you to an opponent…');
    const queueRef = db.ref('matchmaking/waiting');
    const roomCandidate = randomCode();
    const lobbyData = {
      hostUid: uid, hostName: playerName, hostProfile: profileCharacterId,
      guestUid: null, guestName: null, guestProfile: null,
      status: 'waiting', createdAt: firebase.database.ServerValue.TIMESTAMP
    };

    // Create a private match internally; players never see or enter a room code.
    const roomResult = await db.ref('rooms/' + roomCandidate + '/lobby')
      .transaction(current => current === null ? lobbyData : undefined, undefined, false);
    if (!roomResult.committed) throw new Error('Could not start matchmaking. Please refresh and try again.');

    const queueResult = await queueRef.transaction(current => {
      if (!current || !current.hostUid || current.hostUid === uid) {
        return { hostUid: uid, roomCode: roomCandidate, createdAt: firebase.database.ServerValue.TIMESTAMP };
      }
      if (current.guestUid) return current;
      return { ...current, guestUid: uid, guestName: playerName, guestProfile: profileCharacterId };
    }, undefined, false);

    const queue = queueResult.snapshot.val();
    if (queue && queue.hostUid === uid && queue.guestUid !== uid) {
      // This player is waiting for the next person.
      roomCode = roomCandidate;
      role = 'host';
      roomRef = db.ref('rooms/' + roomCode);
      await enterLobby(db);
      return;
    }

    if (queue && queue.guestUid === uid && queue.roomCode) {
      // This player joined the person already waiting.
      roomCode = queue.roomCode;
      role = 'guest';
      roomRef = db.ref('rooms/' + roomCode);
      const joinResult = await roomRef.child('lobby').transaction(current => {
        if (!current || current.status !== 'waiting' || current.guestUid) return;
        current.guestUid = uid;
        current.guestName = playerName;
        current.guestProfile = profileCharacterId;
        current.status = 'choosing';
        return current;
      }, undefined, false);
      if (!joinResult.committed) throw new Error('Matchmaking could not complete. Please refresh and try again.');
      await queueRef.transaction(current => current && current.guestUid === uid ? null : current, undefined, false);
      await enterLobby(db);
      return;
    }

    throw new Error('Could not find a match. Please refresh and try again.');
  } catch (e) {
    console.error(e);
    msg('homeMessage', e.message || 'Could not connect to an opponent.');
  }
}
function detachListeners() {
  if (lobbyListener && roomRef) roomRef.child('lobby').off('value', lobbyListener);
  if (readyListener && roomRef) roomRef.child('ready').off('value', readyListener);
  if (chatListener && roomRef) roomRef.child('chat').off('child_added', chatListener);
  if (presenceListener && roomRef) roomRef.child('presence').off('value', presenceListener);
  if (presenceRef) presenceRef.onDisconnect().cancel();
  lobbyListener = readyListener = chatListener = presenceListener = null; presenceRef = null;
}
async function enterLobby(db) {
  show('lobby');
  $('roomCodeDisplay').textContent = 'AUTO-MATCH';
  $('enterGameBtn').disabled = true;
  $('copyCodeBtn').hidden = true;
  presenceRef = roomRef.child('presence/' + uid);
  await presenceRef.onDisconnect().set(false);
  await presenceRef.set(true);
  let entering = false;
  lobbyListener = roomRef.child('lobby').on('value', snap => {
    if (!snap.exists()) { msg('lobbyStatus','Match no longer exists.'); return; }
    const l = snap.val();
    $('hostLobbyName').textContent = l.hostName || 'Player 1';
    $('guestLobbyName').textContent = l.guestName || 'Waiting for opponent…';
    setPortrait('hostLobbyPic', profileCharacter(l.hostProfile));
    if (l.guestProfile) setPortrait('guestLobbyPic', profileCharacter(l.guestProfile));
    else $('guestLobbyPic').innerHTML = '<span>?</span>';
    msg('lobbyStatus', l.guestUid ? 'Opponent connected. Loading the game…' : 'Waiting for an opponent to join…');
    if (l.hostUid && l.guestUid && !entering) {
      entering = true;
      setTimeout(() => enterGame(), 250);
    }
  });
}
function enterGame() {
  roomRef.child('lobby').once('value').then(s => {
    const l=s.val();
    if (!l || !l.hostUid || !l.guestUid) return;
    $('youName').textContent = playerName;
    $('opponentName').textContent = role==='host' ? l.guestName : l.hostName;
    opponentUid = role==='host' ? l.guestUid : l.hostUid;
    setPortrait('youPic', profileCharacter(profileCharacterId));
    setPortrait('opponentPic', profileCharacter(role==='host' ? l.guestProfile : l.hostProfile));
    $('chatRoomCode').textContent = 'LIVE MATCH';
    $('lockBtn').disabled = true; $('snipeBtn').disabled = true;
    selected=null; locked=false; myEliminated={};
    $('lockBtn').textContent='Lock in character';
    msg('readyStatus','Choose one secret character. Your opponent cannot see your pick.');
    renderBoard(); show('game');
    listenReady(); listenChat(); listenPresence();
  }).catch(e=>msg('lobbyStatus',e.message));
}
function listenReady() {
  readyListener = roomRef.child('ready').on('value', snap => {
    const ready=snap.val()||{};
    const mine=!!ready[uid];
    const otherReady=!!ready[opponentUid];
    if (mine && otherReady) msg('readyStatus','Both secret characters are locked. The match is live!');
    else if (mine) msg('readyStatus','Your character is locked. Waiting for your opponent to lock theirs…');
    else msg('readyStatus',otherReady ? 'Your opponent has locked in. Choose your secret character.' : 'Choose one secret character. Your opponent cannot see your pick.');
  });
}
function listenPresence() {
  presenceListener = roomRef.child('presence').on('value', snap => {
    const p=snap.val()||{}, otherUid=role==='host' ? 'guestUid' : 'hostUid';
    roomRef.child('lobby').once('value').then(l=>{ const other=(l.val()||{})[otherUid]; const online=!!(other && p[other]); $('opponentOnline').textContent=online?'ONLINE':'OFFLINE'; $('opponentOnline').classList.toggle('offline',!online); });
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
  await roomRef.child('chat').push({senderUid:uid,senderName:playerName,text:value,type,createdAt:firebase.database.ServerValue.TIMESTAMP,...extra});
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
  if(!selected||locked)return;
  try {
    await roomRef.child('private/'+uid+'/secretCharacter').set(selected);
    await roomRef.child('ready/'+uid).set(true);
    locked=true;$('lockBtn').disabled=true;$('lockBtn').textContent='Character locked';
    msg('gameMessage','Your secret character is locked. Your opponent cannot see it. Click cards to eliminate or restore them.');
    $('snipeBtn').disabled=false;renderBoard();
  } catch(e) { msg('gameMessage','Could not lock your character: '+e.message); }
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
async function leaveRoom() {
  detachListeners();
  try { if(roomRef && uid) { await roomRef.child('presence/'+uid).remove(); if(role==='host') await roomRef.child('lobby/status').set('closed'); } } catch(e){}
  roomRef=null;roomCode='';role='';show('home');
}
async function init() {
  const response=await fetch('./characters.json'); if(!response.ok)throw new Error('Could not load characters.json');
  characters=await response.json();
  fillPicker('profileCharacter',profileCharacterId);
  characters.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=`${c.name} — ${c.franchise}`;$('snipeGuessSelect').append(o);});
  [...new Set(characters.map(c=>c.franchise))].sort().forEach(f=>{const o=document.createElement('option');o.value=f;o.textContent=f;$('franchiseFilter').append(o);});
  $('profileCharacter').addEventListener('change',()=>{profileCharacterId=$('profileCharacter').value;setPortrait('profilePreview',profileCharacter(profileCharacterId));});
  updateProfiles();renderBoard();
  $('hostBtn').onclick=startMatchmaking;
  $('showJoinBtn').hidden=true;
  $('joinPanel').hidden=true;
  $('enterGameBtn').hidden=true;
  $('copyCodeBtn').hidden=true;
  $('leaveRoomBtn').onclick=leaveRoom;
  $('lockBtn').onclick=lockPick;
  $('snipeBtn').onclick=snipe;
  $('searchCharacters').oninput=renderBoard;
  $('franchiseFilter').onchange=renderBoard;
  $('resetBoard').onclick=()=>{myEliminated={};renderBoard();msg('gameMessage','Your board has been reset.');};
  $('sendChatBtn').onclick=()=>{const v=$('chatInput').value;sendChat(v).then(()=>$('chatInput').value='').catch(e=>msg('gameMessage',e.message));};
  $('chatInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('sendChatBtn').click();});
  $('wonBtn').onclick=()=>finishResult(true);$('lostBtn').onclick=()=>finishResult(false);
  $('playAgain').onclick=leaveRoom;
}
init().catch(err=>{console.error(err);msg('homeMessage','Could not load the character list. Refresh and try again.');});
