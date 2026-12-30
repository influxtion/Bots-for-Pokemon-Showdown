const issues = 'https://github.com/influxtion/Bots-for-Pokemon-Showdown/issues/new';

// Team check errors can quote nicknames and sets. Issues are public, so leave those out.
export function describe(reason) {
  if (reason?.report) return reason.report;
  const text = String(reason?.message || reason).replace(/\s+/g, ' ');
  if (/^(?:Your|Bot) team — /.test(text)) return 'Team check failed';
  // Battle errors come from the iframe, where instanceof does not match.
  const kind = reason?.name && reason.name !== 'Error' ? reason.name + ': ' : '';
  return (kind + text).slice(0, 200);
}

// Opens a draft on GitHub. The player reads, edits and submits it there.
export function reportUrl({ format, opponent, turn, problem }) {
  const chromeVersion = /Chrome\/([\d.]+)/.exec(navigator.userAgent)?.[1];
  const details = [
    'Extension: ' + chrome.runtime.getManifest().version,
    'Chrome: ' + (chromeVersion || 'unknown') + ' on ' + (navigator.userAgentData?.platform || 'unknown'),
    'Format: ' + format,
    'Opponent: ' + opponent,
    turn !== undefined && 'Turn: ' + turn,
    problem && 'Last error: ' + problem,
  ].filter(Boolean);
  const body =
    '<!-- This report is public. Leave out team exports and personal details. -->\n\n' +
    '**What went wrong?**\n\n\n\n' +
    '**What were you doing when it happened?**\n\n\n\n' +
    '**Details**\n```\n' + details.join('\n').replaceAll('`', "'") + '\n```\n';
  return issues + '?' + new URLSearchParams({ title: 'Bug: ', body });
}
