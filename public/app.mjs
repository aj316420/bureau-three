import { demoReply, starters } from './demo.mjs';
import { cleanPersona, maxPersonaLength, personaPrompt, teammateIds, teammateNames } from './personas.mjs';

const briefEndpoint = new URL('./api/brief', import.meta.url);
const get = (id) => document.getElementById(id);
const form = get('composer');
const input = get('message');
const agent = get('agent');
const engine = get('engine');
const thread = get('thread');
const error = get('form-error');
const submit = form.querySelector('[type=submit]');
const portraits = [...document.querySelectorAll('[data-agent]')];
const agentNames = { team: 'Full team', ...teammateNames };
const storageKey = 'bureau-three-thread-v1';
const personaStorageKey = 'bureau-three-personas-v1';
const profiles = new Map();
const keys = new Map();
const providers = {
  openai: { link: 'https://platform.openai.com/api-keys', label: 'Get an OpenAI API key ↗', defaultEngine: 'sol' },
  gemini: { link: 'https://aistudio.google.com/apikey', label: 'Get a Gemini API key ↗', defaultEngine: 'gemini' },
  anthropic: { link: 'https://platform.claude.com/keys/api-keys', label: 'Get an Anthropic API key ↗', defaultEngine: 'opus' }
};
const keyDialog = get('key-dialog');
const keyProvider = get('key-provider');
const keyInput = get('provider-key');
const providerFor = { sol: 'openai', astra: 'openai', gemini: 'gemini', opus: 'anthropic', fable: 'anthropic' };
let pending = false;
let messages = [];
let loadingAccess = true;
const studioModels = { 'shared-claude': 'Studio Claude', 'shared-openai': 'Studio GPT', 'shared-gemini': 'Studio Gemini' };
const availableStudioEngines = new Set();
let studioEngine = null;

try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(stored)) messages = stored.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-20);
} catch {
  // The workspace also works when storage is unavailable.
}

try {
  const stored = JSON.parse(localStorage.getItem(personaStorageKey) || '{}');
  for (const id of teammateIds) {
    const profile = stored?.[id];
    const markdown = cleanPersona(profile?.markdown);
    if (markdown && typeof profile.name === 'string') profiles.set(id, { name: profile.name, markdown });
  }
} catch {
  // Persona uploads still work for the current tab.
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(messages.slice(-20)));
  } catch {
    // Keep the current conversation in memory when storage is unavailable.
  }
}

function updateMode() {
  const shared = availableStudioEngines.has(engine.value);
  const personal = keys.has(providerFor[engine.value]);
  get('mode').classList.toggle('live', shared || personal);
  get('mode').lastElementChild.textContent = shared ? studioModels[engine.value] : personal ? 'Your API key' : 'Demo mode';
  get('key-settings').textContent = keys.size ? 'Manage API keys' : 'Connect API key';
  const usesFable = engine.value === 'fable';
  get('fable-retention').hidden = !usesFable;
  if (usesFable) engine.setAttribute('aria-describedby', 'fable-retention');
  else engine.removeAttribute('aria-describedby');
  for (const option of engine.options) {
    if (Object.hasOwn(studioModels, option.value)) {
      option.hidden = option.disabled = !availableStudioEngines.has(option.value);
    } else {
      option.disabled = option.value !== 'demo' && !keys.has(providerFor[option.value]);
    }
  }
}

async function loadAccess() {
  try {
    const response = await fetch(briefEndpoint, { signal: AbortSignal.timeout(4000) });
    if (response.ok) {
      const config = await response.json();
      for (const name of config.studioEngines ?? [config.access]) {
        if (Object.hasOwn(studioModels, name)) availableStudioEngines.add(name);
      }
      if (availableStudioEngines.has(config.access)) studioEngine = config.access;
      if (studioEngine && engine.value === 'demo') engine.value = studioEngine;
    }
  } catch {
    // Keep demo mode available if the service is offline.
  } finally {
    loadingAccess = false;
    updateMode();
    submit.disabled = false;
  }
}

function showProvider() {
  const provider = providers[keyProvider.value];
  const connected = keys.has(keyProvider.value);
  const link = get('get-key');
  link.href = provider.link;
  link.textContent = provider.label;
  keyInput.value = '';
  get('key-remove').hidden = !connected;
  const status = get('key-status');
  status.hidden = !connected;
  status.textContent = connected ? 'A key is connected for this tab.' : '';
}

get('key-settings').addEventListener('click', () => {
  if (keys.has(providerFor[engine.value])) keyProvider.value = providerFor[engine.value];
  showProvider();
  keyDialog.showModal();
});
get('key-close').addEventListener('click', () => keyDialog.close());
keyDialog.addEventListener('close', () => { keyInput.value = ''; });
keyProvider.addEventListener('change', showProvider);
get('key-remove').addEventListener('click', () => {
  keys.delete(keyProvider.value);
  if (providerFor[engine.value] === keyProvider.value) engine.value = studioEngine || 'demo';
  showProvider();
  updateMode();
});
get('key-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const key = keyInput.value.trim();
  if (!/^[!-~]{12,512}$/.test(key)) {
    const status = get('key-status');
    status.textContent = 'Paste a complete API key without spaces.';
    status.hidden = false;
    return;
  }
  keys.set(keyProvider.value, key);
  if (providerFor[engine.value] !== keyProvider.value) {
    engine.value = providers[keyProvider.value].defaultEngine;
  }
  updateMode();
  keyDialog.close();
});
engine.addEventListener('change', updateMode);

const personaDialog = get('persona-dialog');
const personaSettings = get('persona-settings');
const personaMember = get('persona-member');
const personaFile = get('persona-file');
const personaStatus = get('persona-status');
const personaRemove = get('persona-remove');
const promptField = get('persona-prompt');
const copyStatus = get('persona-copy-status');
promptField.value = personaPrompt;

function showPersona() {
  const profile = profiles.get(personaMember.value);
  personaStatus.classList.remove('invalid');
  personaStatus.textContent = profile ? 'Attached: ' + profile.name : 'No persona attached.';
  personaRemove.hidden = !profile;
  personaSettings.textContent = profiles.size ? 'Team personas (' + profiles.size + ')' : 'Team personas';
}

function savePersonas() {
  try {
    localStorage.setItem(personaStorageKey, JSON.stringify(Object.fromEntries(profiles)));
  } catch {
    personaStatus.textContent += ' Changes apply to this tab only.';
  }
}

personaSettings.addEventListener('click', () => {
  if (teammateIds.includes(agent.value)) personaMember.value = agent.value;
  showPersona();
  copyStatus.textContent = '';
  personaDialog.showModal();
});
get('persona-close').addEventListener('click', () => personaDialog.close());
personaMember.addEventListener('change', showPersona);
personaRemove.addEventListener('click', () => {
  profiles.delete(personaMember.value);
  showPersona();
  savePersonas();
});
personaFile.addEventListener('change', async () => {
  const file = personaFile.files?.[0];
  if (!file) return;
  const member = personaMember.value;
  personaFile.disabled = personaMember.disabled = personaRemove.disabled = true;
  try {
    if (!/\.(md|markdown)$/i.test(file.name)) throw new Error('Choose a .md or .markdown file.');
    const markdown = file.size <= 4 * maxPersonaLength ? cleanPersona(await file.text()) : null;
    if (!markdown) throw new Error('Use a plain-text Markdown file with 1 to 12,000 characters.');
    profiles.set(member, { name: file.name.slice(0, 200), markdown });
    showPersona();
    savePersonas();
  } catch (failure) {
    personaStatus.textContent = failure.name === 'Error' ? failure.message : 'Could not read the Markdown file. Try again.';
    personaStatus.classList.add('invalid');
  } finally {
    personaFile.value = '';
    personaFile.disabled = personaMember.disabled = personaRemove.disabled = false;
  }
});
get('persona-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(personaPrompt);
    copyStatus.textContent = 'Prompt copied.';
  } catch {
    promptField.select();
    copyStatus.textContent = 'Prompt selected. Copy it with your keyboard or device menu.';
  }
});
showPersona();

function setAgent(value) {
  agent.value = value;
  for (const portrait of portraits) {
    portrait.setAttribute('aria-pressed', String(portrait.dataset.agent === value));
  }
}

function appendInline(parent, value) {
  for (const token of value.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)) {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.append(strong);
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.append(code);
    } else {
      parent.append(token);
    }
  }
}

function appendAnswer(parent, value) {
  let list = null;
  for (const line of value.split('\n')) {
    const current = line.trim();
    if (!current) {
      list = null;
      continue;
    }
    const heading = current.match(/^#{1,6}\s+(.+)$/);
    const item = current.match(/^(?:([-*])|\d+[.)])\s+(.+)$/);
    if (item) {
      const type = item[1] ? 'UL' : 'OL';
      if (!list || list.tagName !== type) {
        list = document.createElement(type);
        parent.append(list);
      }
      const row = document.createElement('li');
      appendInline(row, item[2]);
      list.append(row);
      continue;
    }
    list = null;
    const block = document.createElement(heading ? 'h3' : 'p');
    appendInline(block, heading ? heading[1] : current);
    parent.append(block);
  }
}

function action(label, run) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => run(button));
  return button;
}

function render() {
  thread.replaceChildren();
  thread.hidden = !messages.length && !pending;
  for (const message of messages) {
    const card = document.createElement('article');
    card.className = 'message ' + message.role;
    const label = document.createElement('span');
    label.className = 'message-label';
    label.textContent = typeof message.label === 'string'
      ? message.label.replace(/^(Kai|Mira|Eva)(?= · )/, (name) => agentNames[name.toLowerCase()])
      : message.role === 'user' ? 'You' : 'Bureau Three';
    const content = document.createElement('div');
    content.className = 'message-content';
    if (message.role === 'user') content.textContent = message.content;
    else appendAnswer(content, message.content);
    card.append(label, content);
    if (message.role === 'assistant') {
      const actions = document.createElement('div');
      actions.className = 'thread-actions';
      actions.append(action('Copy response', async (button) => {
        try {
          await navigator.clipboard.writeText(message.content);
          button.textContent = 'Copied';
        } catch {
          button.textContent = 'Clipboard unavailable';
        }
      }), action('Download', () => {
        const url = URL.createObjectURL(new Blob([message.content], { type: 'text/markdown;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'bureau-three-brief.md';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }));
      card.append(actions);
    }
    thread.append(card);
  }
  if (pending) {
    const working = document.createElement('div');
    working.className = 'empty-message';
    working.textContent = agentNames[agent.value] + ' is working on your brief…';
    thread.append(working);
  } else if (messages.length) {
    const actions = document.createElement('div');
    actions.className = 'thread-actions';
    actions.append(action('New conversation', () => {
      messages = [];
      save();
      render();
      error.hidden = true;
      input.focus();
    }));
    thread.append(actions);
  }
}

for (const portrait of portraits) {
  portrait.addEventListener('click', () => {
    if (pending) return;
    setAgent(portrait.dataset.agent);
    get('brief').scrollIntoView();
    input.focus({ preventScroll: true });
  });
}
agent.addEventListener('change', () => setAgent(agent.value));

for (const button of document.querySelectorAll('[data-starter]')) {
  button.addEventListener('click', () => {
    input.value = starters[button.dataset.starter];
    input.focus();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const brief = input.value.trim();
  if (!brief || pending || loadingAccess) return;
  const selectedAgent = agent.value;
  const selectedEngine = engine.value;
  const providerKey = keys.get(providerFor[selectedEngine]);
  pending = true;
  agent.disabled = true;
  engine.disabled = true;
  submit.disabled = true;
  error.hidden = true;
  input.value = '';
  const previous = messages;
  messages = [...previous, { role: 'user', content: brief }].slice(-20);
  render();
  try {
    const history = messages.slice(-9);
    const first = history.findIndex((message) => message.role === 'user');
    const body = {
      agent: selectedAgent, engine: selectedEngine,
      messages: history.slice(first).map(({ role, content }) => ({ role, content: content.slice(0, role === 'user' ? 4000 : 14000) }))
    };
    let result;
    if (providerKey || availableStudioEngines.has(selectedEngine)) {
      const active = selectedAgent === 'team' ? teammateIds : [selectedAgent];
      body.personas = Object.fromEntries(active.filter((id) => profiles.has(id)).map((id) => [id, profiles.get(id).markdown]));
      const headers = { 'Content-Type': 'application/json' };
      if (providerKey) headers.Authorization = 'Bearer ' + providerKey;
      const response = await fetch(briefEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(55000)
      });
      result = await response.json();
      if (!response.ok) throw new Error(result.error || 'The model is unavailable. Try again.');
    } else {
      result = { text: demoReply(body), model: 'Sample plan' };
    }
    messages = [...messages, { role: 'assistant', content: result.text, label: agentNames[selectedAgent] + ' · ' + result.model }].slice(-20);
    save();
  } catch (failure) {
    messages = previous;
    if (!input.value) input.value = brief;
    error.textContent = failure.name === 'TimeoutError' ? 'The model took too long. Try again.' : failure.message;
    error.hidden = false;
  } finally {
    pending = false;
    agent.disabled = false;
    engine.disabled = false;
    submit.disabled = false;
    render();
    if (error.hidden) thread.lastElementChild?.previousElementSibling?.scrollIntoView({ block: 'nearest' });
  }
});

const audio = get('audio');
const track = get('track');
const play = get('play');
const seek = get('seek');
const player = get('soundtrack');
const tracks = ['odyssey.mp3', 'sahara-01.mp3', 'sahara-02.mp3', 'for-you.mp3'].map((file) => new URL('./assets/' + file, import.meta.url).href);
const startupPlayback = new AbortController();

function audioError() {
  get('audio-error').textContent = 'Playback is unavailable. Select a track and try again.';
  get('audio-error').hidden = false;
}

async function startAudio({ quietIfBlocked = false } = {}) {
  get('audio-error').hidden = true;
  try {
    await audio.play();
  } catch (failure) {
    if (failure.name === 'AbortError') return;
    if (quietIfBlocked && failure.name === 'NotAllowedError') return;
    audioError();
  }
}

function startOnInteraction(event) {
  if (!event.isTrusted || event.target === play) return;
  if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
  startupPlayback.abort();
  if (audio.paused) void startAudio({ quietIfBlocked: true });
}

function chooseTrack(index, resume) {
  track.value = String(index);
  audio.src = tracks[index];
  seek.value = '0';
  seek.disabled = true;
  get('time').textContent = '0:00';
  get('audio-error').hidden = true;
  if (resume) void startAudio();
}

function updatePlayer() {
  const playing = !audio.paused && !audio.ended;
  play.textContent = playing ? '❚❚' : '▶';
  play.setAttribute('aria-label', playing ? 'Pause soundtrack' : 'Play soundtrack');
  player.classList.toggle('playing', playing);
  get('sound-jump').classList.toggle('playing', playing);
}

get('sound-jump').addEventListener('click', () => {
  player.scrollIntoView();
  play.focus({ preventScroll: true });
});
play.addEventListener('click', () => {
  startupPlayback.abort();
  if (audio.paused) void startAudio();
  else audio.pause();
});
track.addEventListener('change', () => chooseTrack(Number(track.value), !audio.paused));
get('next').addEventListener('click', () => chooseTrack((Number(track.value) + 1) % tracks.length, !audio.paused));
audio.addEventListener('ended', () => chooseTrack((Number(track.value) + 1) % tracks.length, true));
audio.addEventListener('play', () => {
  startupPlayback.abort();
  updatePlayer();
});
audio.addEventListener('pause', updatePlayer);
audio.addEventListener('emptied', updatePlayer);
audio.addEventListener('error', audioError);
// Metadata may already be cached before the module runs. A stream can
// also report an indefinite duration until enough audio is buffered.
function syncSeek() {
  seek.disabled = Boolean(audio.error) || !Number.isFinite(audio.duration) || audio.duration <= 0;
}
for (const event of ['loadedmetadata', 'durationchange', 'emptied', 'error']) {
  audio.addEventListener(event, syncSeek);
}
syncSeek();
audio.addEventListener('timeupdate', () => {
  if (seek.disabled) syncSeek();
  if (!seek.disabled) seek.value = String(100 * audio.currentTime / audio.duration);
  const seconds = Math.floor(audio.currentTime);
  get('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
});
seek.addEventListener('input', () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) * audio.duration / 100;
});

render();
void loadAccess();
document.addEventListener('click', startOnInteraction, { signal: startupPlayback.signal });
document.addEventListener('keydown', startOnInteraction, { signal: startupPlayback.signal });
void startAudio({ quietIfBlocked: true });

// Keep keyboard focus with the visible navigation or brief.
const menu = document.querySelector('.menu');
const navigation = get('navigation');
function toggleNavigation(open) {
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
  if (open) navigation.querySelector('a').focus({ preventScroll: true });
}
menu.addEventListener('click', () => toggleNavigation(!navigation.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleNavigation(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.site-head')) toggleNavigation(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleNavigation(false);
    menu.focus();
  }
});
document.documentElement.classList.add('enhanced');
get('start-brief').addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  get('brief').scrollIntoView();
  input.focus({ preventScroll: true });
});
