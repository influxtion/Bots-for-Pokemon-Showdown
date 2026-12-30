const base = 'https://35-209-23-208.sslip.io/v1/';
const token = /^[a-f0-9]{64}$/;
// The service's own wording can quote a team. Show it to the player, but give bug reports a summary.
function serverError(message, report) {
  return Object.assign(Error(message), { report });
}
async function request(path, body) {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    throw serverError(
      data.error?.message || 'Cloud server unavailable. Try again shortly.',
      'Cloud server error, HTTP ' + res.status,
    );
  }
  return data;
}
export const capacity = () => request('info');

function release(path) {
  return fetch(base + path, {
    method: 'DELETE',
    credentials: 'omit',
    redirect: 'error',
    keepalive: true,
  }).catch(() => {});
}

// Only the extension's own session uses the desktop protocol. Clear the
// tab- and URL-specific handshake rule as soon as the connection opens.
async function connect(address, signal) {
  const { id: tab } = await chrome.tabs.getCurrent();
  const id = tab + 1;
  const rules = chrome.declarativeNetRequest;
  await rules.updateSessionRules({
    removeRuleIds: [id],
    addRules: [
      {
        id,
        action: { type: 'modifyHeaders', requestHeaders: [{ header: 'origin', operation: 'remove' }] },
        condition: {
          initiatorDomains: [chrome.runtime.id],
          tabIds: [tab],
          resourceTypes: ['websocket'],
          urlFilter: '|' + address + '|',
        },
      },
    ],
  });
  try {
    signal.throwIfAborted();
    return await new Promise((resolve, reject) => {
      const ws = new WebSocket(address);
      const deadline = setTimeout(() => ws.close(), 12000);
      signal.addEventListener('abort', () => ws.close(), { once: true });
      ws.onopen = () => {
        clearTimeout(deadline);
        resolve(ws);
      };
      ws.onclose = () => {
        clearTimeout(deadline);
        reject(Error('Could not connect to the practice server.'));
      };
    });
  } finally {
    // Install the message handler before the next event, even when the
    // engine was already ready at handshake time.
    void rules.updateSessionRules({ removeRuleIds: [id] }).catch(() => {});
  }
}

export class CloudSeat {
  controller = new AbortController();
  constructor({ choose, fail, status }) {
    Object.assign(this, { choose, fail, status });
  }
  async start(bot, format, team) {
    const signal = this.controller.signal;
    let result = await request('sessions', { bot, format, team, preset: 'full', queue: true });
    while (result.queued) {
      if (!token.test(result.ticket)) throw Error('Invalid queue response.');
      this.path = 'queue/' + result.ticket;
      if (signal.aborted) return release(this.path);
      this.status('In queue · Position ' + result.position + ' of ' + result.waiting);
      await new Promise((resolve) => {
        this.wake = resolve;
        this.timer = setTimeout(resolve, 3000);
      });
      signal.throwIfAborted();
      result = await request(this.path);
    }
    if (!token.test(result.id)) throw Error('Invalid cloud session.');
    this.path = 'sessions/' + result.id;
    if (signal.aborted) return release(this.path);
    this.status('Loading the cloud engine…');
    const address = base.replace('https:', 'wss:') + this.path + '/socket';
    const ws = (this.ws = await connect(address, signal));
    await new Promise((resolve, reject) => {
      const stop = (error) => {
        clearTimeout(this.timer);
        reject(error);
        if (!signal.aborted) this.fail(error);
      };
      this.timer = setTimeout(() => stop(Error('The engine took too long to load.')), 120000);
      ws.onclose = () => stop(Error('The cloud session ended. Start a new challenge to reconnect.'));
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            clearTimeout(this.timer);
            resolve();
          }
          if (msg.type === 'error') {
            throw serverError(msg.message || 'The bot stopped responding.', 'Cloud engine error');
          }
          if (msg.type === 'choice') {
            if (
              !/^\/(?:choose move [a-z0-9]{1,40}(?: terastallize)?|switch [1-6]|team [1-6]{1,6})$/.test(
                msg.choice,
              )
            )
              throw Error('Invalid cloud decision.');
            this.choose(msg);
          }
        } catch (error) {
          stop(error);
        }
      };
    });
  }
  send(data) {
    if (this.ws.readyState !== WebSocket.OPEN) throw Error('The cloud connection closed.');
    this.ws.send(JSON.stringify({ type: 'frame', data }));
  }
  close() {
    if (this.controller.signal.aborted) return;
    this.controller.abort();
    clearTimeout(this.timer);
    this.wake?.();
    if (this.path) return release(this.path);
  }
}
