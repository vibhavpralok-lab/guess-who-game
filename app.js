let characters = [];
let selected = null;
let locked = false;
let myEliminated = {};
let playerName = '';
let opponentName = '';
let profileCharacterId = 'c001';
let opponentCharacterId = 'c002';
const $ = id => document.getElementById(id);
const show = id => { document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); $(id).classList.add('active'); };
const msg = (id, t) => { if ($(id)) $(id).textContent = t; };
const cleanName = s => s.trim().slice(0, 20);
function profileCharacter(id) { return characters.find(c => c.id === id) || characters[0]; }
function portraitMarkup(c) {
  if (!c) return '<span>?</span>';
  if (c.imageType === 'anonymous') return '<span>♙</span>';
  if (c.imageUrl) return `<img src="${c.imageUrl}" alt="${c.name}">`;
  return `<span>${c.name.split(/\s+/).map(x => x[0]).slice(0, 2).join('')}</span>`;
}
function setPortrait(elId, c) { const el = $(elId); if (el && c) { el.innerHTML = portraitMarkup(c); el.title = c.name; } }
function fillPicker(id, selectedId) {
  const sel = $(id);
  characters.forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = `${c.name} — ${c.franchise}`; sel.append(o); });
  sel.value = selectedId;
}
function updateProfiles() {
  profileCharacterId = $('profileCharacter').value;
  opponentCharacterId = $('opponentCharacter').value;
  setPortrait('profilePreview', profileCharacter(profileCharacterId));
  setPortrait('opponentPreview', profileCharacter(opponentCharacterId));
}
function validSetup() {
  playerName = cleanName($('playerName').value);
  opponentName = cleanName($('opponentNameInput').value) || 'Opponent';
  if (!playerName) { msg('homeMessage', 'Please enter your name first.'); return false; }
  return true;
}
function startGame() {
  if (!validSetup()) return;
  $('youName').textContent = playerName;
  $('opponentName').textContent = opponentName;
  setPortrait('youPic', profileCharacter(profileCharacterId));
  setPortrait('opponentPic', profileCharacter(opponentCharacterId));
  selected = null; locked = false; myEliminated = {};
  $('lockBtn').disabled = true;
  $('snipeBtn').disabled = true;
  $('pickPanel').querySelector('span').textContent = 'Choose your secret character, then lock it in.';
  $('lockBtn').textContent = 'Lock in character';
  renderBoard();
  show('game');
}
function renderBoard() {
  const grid = $('characterGrid');
  if (!grid) return;
  const search = $('searchCharacters').value.toLowerCase();
  const franchise = $('franchiseFilter').value;
  const filtered = characters.filter(c => (!franchise || c.franchise === franchise) && (!search || (c.name + ' ' + c.franchise).toLowerCase().includes(search)));
  grid.innerHTML = '';
  filtered.forEach(c => {
    const el = document.createElement('button');
    el.className = 'character-card' + (!locked && selected === c.id ? ' selected' : '') + (myEliminated[c.id] ? ' eliminated' : '');
    el.type = 'button'; el.setAttribute('aria-label', c.name);
    const portrait = c.imageType === 'anonymous' ? '<div class="portrait-placeholder anonymous"><span>♙</span></div>' : c.imageUrl ? `<img src="${c.imageUrl}" alt="${c.name}" loading="lazy">` : `<div class="portrait-placeholder">${c.name.split(/\s+/).map(x => x[0]).slice(0,2).join('')}</div>`;
    el.innerHTML = `${portrait}<div class="character-info"><b>${c.name}</b><span>${c.franchise}</span></div>`;
    el.addEventListener('click', () => {
      if (!locked) { selected = c.id; $('lockBtn').disabled = false; }
      else { myEliminated[c.id] = !myEliminated[c.id]; }
      renderBoard();
    });
    grid.append(el);
  });
  $('remainingCount').textContent = characters.filter(c => !myEliminated[c.id]).length;
}
function lockPick() {
  if (!selected) return;
  locked = true;
  $('lockBtn').disabled = true;
  $('lockBtn').textContent = 'Character locked';
  $('pickPanel').querySelector('span').textContent = 'Your secret character is locked. Keep it secret and eliminate characters on your board.';
  $('snipeBtn').disabled = false;
  msg('gameMessage', 'Locked in. Click cards to eliminate or restore them. Choose your final guess in the SNIPE box.');
  renderBoard();
}
function snipe() {
  const guessId = $('snipeGuessSelect').value;
  if (!locked) { msg('gameMessage', 'Lock in your secret character before using SNIPE.'); return; }
  if (!guessId) return;
  const guess = profileCharacter(guessId);
  $('resultTitle').textContent = 'SNIPE';
  $('resultText').textContent = `Your final guess is ${guess.name}. Ask ${opponentName} to reveal their secret character, then confirm the result below.`;
  show('result');
}
function finishResult(won) {
  $('resultTitle').textContent = won ? 'VICTORY' : 'DEFEAT';
  $('resultText').textContent = won ? 'Your guess was correct. You read them perfectly.' : 'Your guess missed. Your opponent takes the match.';
  $('wonBtn').hidden = true; $('lostBtn').hidden = true;
}
async function init() {
  const response = await fetch('./characters.json');
  characters = await response.json();
  fillPicker('profileCharacter', profileCharacterId);
  fillPicker('opponentCharacter', opponentCharacterId);
  characters.forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = `${c.name} — ${c.franchise}`; $('snipeGuessSelect').append(o); });
  [...new Set(characters.map(c => c.franchise))].sort().forEach(f => { const o = document.createElement('option'); o.value = f; o.textContent = f; $('franchiseFilter').append(o); });
  $('profileCharacter').addEventListener('change', updateProfiles);
  $('opponentCharacter').addEventListener('change', updateProfiles);
  updateProfiles(); renderBoard();
  $('startBtn').onclick = startGame;
  $('lockBtn').onclick = lockPick;
  $('snipeBtn').onclick = snipe;
  $('searchCharacters').oninput = renderBoard;
  $('franchiseFilter').onchange = renderBoard;
  $('resetBoard').onclick = () => { myEliminated = {}; renderBoard(); msg('gameMessage', 'Your board has been reset.'); };
  $('leaveLobby').onclick = () => show('home');
  $('readyBtn').onclick = () => show('game');
  $('wonBtn').onclick = () => finishResult(true);
  $('lostBtn').onclick = () => finishResult(false);
  $('playAgain').onclick = () => location.reload();
}
init().catch(err => { console.error(err); msg('homeMessage', 'Could not load the character list. Refresh the page and try again.'); });
