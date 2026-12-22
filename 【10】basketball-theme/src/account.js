export function createAccountActions(host, signal, showSaveDialog, toast, renderUser) {
  // Standalone HTML has no Freelog session. Do not invent a login URL.
  if (!host.__MICRO_APP_ENVIRONMENT__ && !host.microApp) {
    return { save: () => { if (!signal.aborted) showSaveDialog(); } };
  }

  let latest = 0;
  const getSDK = () => host.microApp?.getData()?.freelogApp;
  function sync() {
    if (signal.aborted) return;
    let user;
    try {
      user = getSDK()?.getCurrentUser();
    } catch {
      user = null;
    }
    renderUser(user?.username ? user : null);
    return Boolean(user?.username);
  }

  sync();
  try {
    const unsubscribe = getSDK()?.onUserChange?.(sync);
    if (typeof unsubscribe === 'function') signal.addEventListener('abort', unsubscribe, { once: true });
  } catch {
    // Older hosts may lack change notifications. Recheck on each action.
  }

  function start(method, afterLogin) {
    if (signal.aborted) return;
    const attempt = ++latest;
    if (sync()) return afterLogin?.();
    const label = method === 'callRegister' ? '注册' : '登录';
    const unavailable = () => toast(`暂时无法使用 Freelog ${label}，请稍后重试。`);
    try {
      const sdk = getSDK();
      if (typeof sdk?.[method] !== 'function') return unavailable();
      // Keep the SDK call in the original click handler so the popup can open.
      sdk[method](status => {
        if (signal.aborted || attempt !== latest) return;
        latest++;
        if (status != null && status === sdk.resultType?.USER_CANCEL) return;
        if (sync()) afterLogin?.();
      });
    } catch {
      latest++;
      unavailable();
    }
  }

  async function logout() {
    if (signal.aborted || !sync()) return;
    latest++;
    try {
      // Freelog reloads the page on logout. Only reflect SDK-confirmed changes.
      await getSDK().callLoginOut();
      sync();
    } catch {
      if (!signal.aborted) toast('退出登录失败，请稍后重试。');
    }
  }

  return {
    logout,
    requireLogin: next => start('callLogin', next),
    login: () => start('callLogin'),
    register: () => start('callRegister'),
    save: () => start('callLogin', showSaveDialog),
  };
}
