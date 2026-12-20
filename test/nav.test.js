const test = require('node:test');
const assert = require('node:assert');
const { classifyNav, classifyPopup, isLoginHost } = require('../nav');

test('isLoginHost accepts the sign-in hosts Google and Microsoft redirect through', () => {
  for (const h of [
    'accounts.google.com',
    'accounts.google.at',
    'accounts.google.co.uk',
    'accounts.google.com.au',
    'accounts.youtube.com',
    'login.microsoftonline.com',
    'login.microsoft.com',
    'login.live.com',
  ]) {
    assert.ok(isLoginHost(h), h);
  }
});

test('isLoginHost rejects look-alikes', () => {
  for (const h of [
    'accounts.google.evil.com',
    'accounts.google.com.evil.com',
    'accounts.google.co.evil.io',
    'accounts-google.com',
    'evilaccounts.google.com.x',
    'login.live.com.evil.com',
    'login.microsoftonline.com.evil.net',
    'notlogin.live.co',
  ]) {
    assert.ok(!isLoginHost(h), h);
  }
});

test('classifyNav keeps same-service and login hosts in-view, sends the rest out', () => {
  assert.strictEqual(classifyNav('https://app.slack.com/client', 'slack.com'), 'in-view');
  assert.strictEqual(classifyNav('https://accounts.google.de/SetSID', 'google.com'), 'in-view');
  assert.strictEqual(classifyNav('https://evilslack.com/', 'slack.com'), 'external');
  assert.strictEqual(
    classifyNav('https://www.google.com/url?q=https://x.example', 'google.com'),
    'external',
  );
  assert.strictEqual(classifyNav('not a url', 'slack.com'), 'deny');
});

test('classifyPopup sends new-window links out, even on the service domain', () => {
  assert.strictEqual(classifyPopup('https://docs.google.com/document/d/x'), 'external');
  assert.strictEqual(classifyPopup('https://app.slack.com/client'), 'external');
  assert.strictEqual(classifyPopup('https://accounts.google.com/o/oauth2/auth'), 'in-view');
  assert.strictEqual(classifyPopup('not a url'), 'deny');
});

test('isMeetingUrl: only real Meet rooms', () => {
  const { isMeetingUrl } = require('../nav');
  assert.ok(isMeetingUrl('https://meet.google.com/abc-defg-hij'));
  assert.ok(isMeetingUrl('https://meet.google.com/abc-defg-hij?authuser=1'));
  assert.ok(isMeetingUrl('https://meet.google.com/_meet/abc-defg-hij?hs=122'));
  assert.ok(!isMeetingUrl('https://meet.google.com/'));
  assert.ok(!isMeetingUrl('https://meet.google.com/landing'));
  assert.ok(!isMeetingUrl('http://meet.google.com/abc-defg-hij'));
  assert.ok(!isMeetingUrl('https://meet.google.com.evil.com/abc-defg-hij'));
  assert.ok(!isMeetingUrl('not a url'));
});

test('permissionAllowed denies a sub-frame launching an OS protocol handler, keeps calls working', () => {
  const { permissionAllowed } = require('../nav');
  assert.strictEqual(permissionAllowed('openExternal'), false);
  assert.strictEqual(permissionAllowed('geolocation'), false);
  assert.strictEqual(permissionAllowed('geolocation-approximate'), false);
  for (const p of [
    'media',
    'notifications',
    'clipboard-sanitized-write',
    'fullscreen',
    'display-capture',
  ])
    assert.strictEqual(permissionAllowed(p), true, p);
  // main.js needs Electron, so check the wiring in its source.
  const main = require('node:fs').readFileSync(
    require('node:path').join(__dirname, '..', 'main.js'),
    'utf8',
  );
  assert.match(
    main,
    /setPermissionRequestHandler\([^)]*\) =>\s*cb\(permissionAllowed\(permission\)\)/,
  );
});
