export function playFile(play) {
  const name = play.title.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\.json$/i, '').replace(/[. ]+$/, '') || '战术';
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name);
  return {
    filename: (reserved ? '_' : '') + name + '.json',
    blob: new Blob([JSON.stringify(play, null, 2) + '\n'], { type: 'application/json;charset=utf-8' }),
  };
}

export function downloadPlay(play) {
  const { filename, blob } = playFile(play);
  const link = document.createElement('a');
  link.download = filename;
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.hidden = true;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Give the browser time to start reading the file before releasing it.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
