import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccountActions } from '../src/account.js';

function board() {
  const controller = new AbortController();
  const events = [];
  const callbacks = [];
  const users = [];
  const sdk = {
    resultType: { SUCCESS: 1, USER_CANCEL: 2 },
    getCurrentUser: () => null,
    onUserChange(callback) { this.notify = callback; },
    callRegister(callback) { events.push('register'); callbacks.push(callback); },
    callLogin(callback) { events.push('login'); callbacks.push(callback); },
  };
  const host = { __MICRO_APP_ENVIRONMENT__: true, microApp: { getData: () => ({ freelogApp: sdk }) } };
  const actions = createAccountActions(host, controller.signal,
    () => events.push('dialog'), () => events.push('error'), user => users.push(user));
  return { ...actions, events, callbacks, controller, sdk, host, users };
}

test('游客点击保存才登录，成功后仅打开一次命名窗口', () => {
  const { save, events, callbacks, sdk } = board();
  assert.deepEqual(events, []);
  save();
  assert.deepEqual(events, ['login']);
  sdk.getCurrentUser = () => ({ username: 'coach' });
  callbacks[0]();
  callbacks[0]();
  assert.deepEqual(events, ['login', 'dialog']);
});

test('退出后显示游客入口，再次保存时需要登录', async () => {
  const { logout, save, sdk, events, users } = board();
  sdk.getCurrentUser = () => ({ username: 'coach' });
  sdk.notify();
  sdk.callLoginOut = () => {
    events.push('logout');
    sdk.getCurrentUser = () => null;
  };
  await logout();
  assert.equal(users.at(-1), null);
  save();
  assert.deepEqual(events, ['logout', 'login']);
});

test('退出失败保留当前用户，卸载后不再触发退出', async () => {
  const { logout, sdk, events, users, controller } = board();
  sdk.getCurrentUser = () => ({ username: 'coach' });
  sdk.callLoginOut = async () => {
    events.push('logout');
    throw new Error('offline');
  };
  await logout();
  assert.equal(users.at(-1).username, 'coach');
  controller.abort();
  await logout();
  assert.deepEqual(events, ['logout', 'error']);
});

test('已登录用户直接保存，退出登录后再次检查', () => {
  const { save, events, sdk } = board();
  sdk.getCurrentUser = () => ({ username: 'coach' });
  save();
  sdk.getCurrentUser = () => ({});
  save();
  assert.deepEqual(events, ['dialog', 'login']);
});

test('取消后可以重试，忽略过期回调和卸载后的回调', () => {
  const { save, events, callbacks, sdk, controller } = board();
  save();
  callbacks[0]();
  save();
  save();
  sdk.getCurrentUser = () => ({ username: 'coach' });
  callbacks[1]();
  controller.abort();
  callbacks[2]();
  assert.deepEqual(events, ['login', 'login', 'login']);
});

test('节点未提供登录接口或调用失败时不绕过登录', () => {
  const { save, events, host, sdk } = board();
  sdk.callLogin = () => { throw new Error('unavailable'); };
  save();
  delete host.microApp;
  save();
  assert.deepEqual(events, ['error', 'error']);
});

test('独立离线版保留本地保存功能', () => {
  const events = [];
  const { save } = createAccountActions({}, new AbortController().signal,
    () => events.push('dialog'), assert.fail, assert.fail);
  save();
  assert.deepEqual(events, ['dialog']);
});

for (const entry of ['login', 'register']) {
  test(`顶部 ${entry} 直接打开对应入口，成功后更新头像和用户名，不触发保存`, () => {
    const state = board();
    const { sdk, events, callbacks, users } = state;
    assert.deepEqual(users, [null]);
    state[entry]();
    assert.deepEqual(events, [entry]);
    const user = { username: '教练', headImage: 'https://example.org/coach.jpg' };
    sdk.getCurrentUser = () => user;
    callbacks[0](sdk.resultType.SUCCESS);
    assert.equal(users.at(-1), user);
    assert.deepEqual(events, [entry]);
  });
}

test('账号切换更新信息，卸载后忽略通知', () => {
  const { sdk, users, controller } = board();
  sdk.getCurrentUser = () => ({ username: 'Coach' });
  sdk.notify();
  sdk.getCurrentUser = () => null;
  sdk.notify();
  controller.abort();
  sdk.notify();
  assert.deepEqual(users, [null, { username: 'Coach' }, null]);
});

test('取消保存登录后从顶部注册，不恢复之前的保存请求', () => {
  const { save, register, sdk, callbacks, events } = board();
  save();
  callbacks[0](sdk.resultType.USER_CANCEL);
  register();
  sdk.getCurrentUser = () => ({ username: 'Coach' });
  callbacks[1](sdk.resultType.SUCCESS);
  assert.deepEqual(events, ['login', 'register']);
});
