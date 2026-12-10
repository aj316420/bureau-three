import { demoReply, starters } from './demo.mjs';

const get = (id) => document.getElementById(id);
const form = get('composer');
const input = get('message');
const agent = get('agent');
const engine = get('engine');
const thread = get('thread');
const error = get('form-error');
const submit = form.querySelector('[type=submit]');
const portraits = [...document.querySelectorAll('[data-agent]')];
const handoffButtons = [...document.querySelectorAll('[data-destination]')];
const handoffStatus = get('handoff-status');
const handoffLink = get('handoff-link');
const destinations = {
  chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/' },
  gemini: { label: 'Gemini', url: 'https://gemini.google.com/app' }
};
const agentNames = { team: 'Full team', kai: 'AJ', mira: 'eONE', eva: 'eTWO' };
const storageKey = 'bureau-three-thread-v1';
const keys = new Map();
const providers = {
  openai: { link: 'https://platform.openai.com/api-keys', label: 'Get an OpenAI API key ↗' },
  gemini: { link: 'https://aistudio.google.com/apikey', label: 'Get a Gemini API key ↗' }
};
const keyDialog = get('key-dialog');
const keyProvider = get('key-provider');
const keyInput = get('provider-key');
const providerFor = { sol: 'openai', astra: 'openai', gemini: 'gemini' };
let pending = false;
let messages = [];
let loadingAccess = true;
let studioGemini = false;

try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(stored)) messages = stored.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-20);
} catch {
  // The workspace also works when storage is unavailable.
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(messages.slice(-20)));
  } catch {
    // Keep the current conversation in memory when storage is unavailable.
  }
}

function updateMode() {
  const shared = studioGemini && engine.value === 'shared-gemini';
  const personal = keys.has(providerFor[engine.value]);
  get('mode').classList.toggle('live', shared || personal);
  get('mode').lastElementChild.textContent = shared ? 'Studio Gemini' : personal ? 'Your API key' : 'Demo mode';
  get('key-settings').textContent = keys.size ? 'Manage API keys' : 'Connect API key';
  get('mode-description').textContent = shared
    ? 'Live briefs use Bureau Three’s shared Gemini quota. Google receives the brief and recent conversation.'
    : personal
      ? 'Live briefs use your API key. Conversation history is saved in this browser.'
      : 'Try sample plans, or connect your own API key for live AI.';
  for (const option of engine.options) {
    if (option.value === 'shared-gemini') {
      option.hidden = option.disabled = !studioGemini;
    } else {
      option.disabled = option.value !== 'demo' && !keys.has(providerFor[option.value]);
    }
  }
}

async function loadAccess() {
  try {
    const response = await fetch('/api/brief', { signal: AbortSignal.timeout(4000) });
    if (response.ok) {
      const config = await response.json();
      studioGemini = config.access === 'shared-gemini';
      if (studioGemini && engine.value === 'demo') engine.value = 'shared-gemini';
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
  if (providerFor[engine.value] === keyProvider.value) engine.value = studioGemini ? 'shared-gemini' : 'demo';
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
    engine.value = keyProvider.value === 'openai' ? 'sol' : 'gemini';
  }
  updateMode();
  keyDialog.close();
});
engine.addEventListener('change', updateMode);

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
      clearHandoffFeedback();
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
    clearHandoffFeedback();
    input.value = starters[button.dataset.starter];
    input.focus();
  });
}

function clearHandoffFeedback() {
  handoffStatus.hidden = true;
  handoffLink.hidden = true;
}

input.addEventListener('input', clearHandoffFeedback);
for (const button of handoffButtons) {
  button.addEventListener('click', async () => {
    clearHandoffFeedback();
    const brief = input.value;
    if (!brief.trim()) {
      handoffStatus.textContent = 'Enter a brief to copy.';
      handoffStatus.hidden = false;
      input.focus();
      return;
    }

    const { label, url } = destinations[button.dataset.destination];
    for (const choice of handoffButtons) choice.disabled = true;
    let copied = false;
    try {
      await navigator.clipboard.writeText(brief);
      copied = true;
    } catch {
      input.focus();
      if (input.value === brief) input.select();
    } finally {
      for (const choice of handoffButtons) choice.disabled = false;
    }

    const tab = copied ? window.open('about:blank', '_blank') : null;
    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
      handoffStatus.textContent = 'Brief copied. Paste it in ' + label + ' to get your answer.';
    } else {
      handoffStatus.textContent = copied
        ? 'Brief copied. Use the link below if your browser blocked the new tab.'
        : 'Automatic copy was unavailable. Copy your brief manually, then open ' + label + '.';
      handoffLink.href = url;
      handoffLink.textContent = 'Continue to ' + label + ' ↗';
      handoffLink.hidden = false;
    }
    handoffStatus.hidden = false;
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
  clearHandoffFeedback();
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
    if (providerKey || selectedEngine === 'shared-gemini') {
      const headers = { 'Content-Type': 'application/json' };
      if (providerKey) headers.Authorization = 'Bearer ' + providerKey;
      const response = await fetch('/api/brief', {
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
const tracks = ['/assets/sahara-01.mp3', '/assets/sahara-02.mp3'];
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
audio.addEventListener('loadedmetadata', () => { seek.disabled = !Number.isFinite(audio.duration); });
audio.addEventListener('timeupdate', () => {
  if (audio.duration) seek.value = String(100 * audio.currentTime / audio.duration);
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
