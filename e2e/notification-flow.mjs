import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'

const mode = process.argv[2], origin = process.env.CORE_E2E_URL
assert.ok(['standalone', 'gateway'].includes(mode), 'Select standalone or gateway')
function loopbackOrigin(value) {
  const url = new URL(value)
  assert.ok(['http:', 'https:'].includes(url.protocol) && url.hostname === '127.0.0.1'
    && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password,
  'Use a disposable installation at a 127.0.0.1 HTTP(S) origin')
}
loopbackOrigin(origin)
assert.ok(process.env.CORE_ADMIN_PASSWORD?.trim(), 'Set the disposable admin password')
assert.ok(['true', 'false'].includes(process.env.CORE_E2E_EXPECT_TENANCY), 'Set the expected tenancy mode')
if (mode === 'gateway') {
  loopbackOrigin(process.env.CORE_MESSAGING_URI)
  assert.ok(Buffer.from(process.env.CORE_JWT_SECRET ?? '', 'base64').length >= 32,
    'Set the isolated backend signing key for the trusted internal request test')
}
const tenancy = process.env.CORE_E2E_EXPECT_TENANCY === 'true'
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0'
async function send(path, { data, headers = {}, method = 'GET', base = origin } = {}) {
  const response = await fetch(base + path, { method, headers: { 'User-Agent': ua, ...headers,
    ...(data === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(15000) })
  return { status: response.status, body: await response.json() }
}
async function api(path, options) {
  const { status, body } = await send(path, options)
  assert.equal(status, 200, path)
  assert.equal(Number(body.code), 200, path + ': ' + body.msg)
  return body.data
}
const account = await api('/management/user/login', { method: 'POST', data: {
  username: 'admin', password: process.env.CORE_ADMIN_PASSWORD, ...(tenancy ? { tenantCode: 'PLATFORM' } : {}),
} })
const headers = { Authorization: 'Bearer ' + account.token }
const admin = await api('/management/user/getLoginUser', { headers })
assert.equal((await api('/management/user/login')).tenantEnabled, tenancy, 'Unexpected tenancy mode')
const messages = [], sockets = new Set()
const smtp = createServer(socket => {
  sockets.add(socket)
  socket.on('close', () => sockets.delete(socket))
  socket.write('220 localhost isolated test sink\r\n')
  let pending = '', body = '', readingBody = false, auth = 0
  socket.on('data', chunk => {
    pending += chunk.toString()
    let newline
    while ((newline = pending.indexOf('\r\n')) >= 0) {
      const line = pending.slice(0, newline); pending = pending.slice(newline + 2)
      if (readingBody) {
        if (line === '.') { messages.push(body); body = ''; readingBody = false; socket.write('250 queued\r\n') }
        else body += line + '\n'
      } else if (auth) {
        if (auth === 1) { auth = 2; socket.write('334 UGFzc3dvcmQ6\r\n') }
        else { auth = 0; socket.write('235 authenticated\r\n') }
      } else if (/^(EHLO|HELO)/i.test(line)) socket.write('250-localhost\r\n250 AUTH LOGIN PLAIN\r\n')
      else if (/^AUTH LOGIN/i.test(line)) { auth = 1; socket.write('334 VXNlcm5hbWU6\r\n') }
      else if (/^AUTH PLAIN/i.test(line)) socket.write('235 authenticated\r\n')
      else if (/^DATA$/i.test(line)) { readingBody = true; socket.write('354 end with dot\r\n') }
      else if (/^QUIT$/i.test(line)) socket.end('221 bye\r\n')
      else socket.write('250 ok\r\n')
    }
  })
})
await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve))
try {
  const name = 'Notify feature ' + randomUUID().slice(0, 8), secret = randomUUID()
  const auditPath = '/management/operLog?title=' + encodeURIComponent('通知渠道账户') + '&pageNum=1&pageSize=100'
  const auditBefore = new Set((await api(auditPath, { headers })).records.map(row => String(row.id)))
  const saved = await api('/messaging/notify/channel-account', { headers, method: 'POST', data: {
    name, channel: 'email', provider: 'smtp', status: 0, isDefault: 0, host: '127.0.0.1',
    port: smtp.address().port, username: 'smtp-feature', secret, senderAddress: 'sender@example.invalid',
  } })
  assert.equal(saved.secretConfigured, true)
  assert.ok(!JSON.stringify(saved).includes(secret))
  const edited = await api('/messaging/notify/channel-account', { headers, method: 'POST', data: {
    ...saved, name: name + ' edited', username: '', secret: '',
  } })
  assert.equal(edited.secretConfigured, true)
  const stale = await send('/messaging/notify/channel-account', { headers, method: 'POST', data: {
    ...saved, name: 'stale account', username: '', secret: '',
  } })
  assert.notEqual(Number(stale.body.code), 200, 'Stale account update is rejected')
  assert.equal((await api('/messaging/notify/channel-account/' + saved.id, { headers })).name, name + ' edited')
  let auditSafe = false
  for (let attempt = 0; attempt < 20 && !auditSafe; attempt++) {
    const logs = (await api(auditPath, { headers })).records.filter(row => !auditBefore.has(String(row.id))
      && row.operUrl === '/messaging/notify/channel-account' && row.status === 0)
    auditSafe = logs.length > 0 && logs.every(row => !JSON.stringify(row).includes(secret) && !row.operParam)
    if (!auditSafe) await delay(250)
  }
  assert.ok(auditSafe, 'Account audit retains the operation without recording credentials')
  const tested = await api(`/messaging/notify/channel-account/${saved.id}/test`, { headers, method: 'POST',
    data: { recipient: 'receiver@example.invalid', title: 'SMTP FEATURE CHECK', content: 'SMTP sink verification' } })
  assert.equal(tested.success, true)
  assert.equal(messages.length, 1)
  assert.ok(messages[0].includes('SMTP sink verification'))

  const code = 'FLOW_' + randomUUID().slice(0, 8).toUpperCase()
  await api('/messaging/notify/config', { headers, method: 'POST', data: { code, name, bizType: 'NOTIFICATION', status: 0 } })
  const config = await api('/messaging/notify/config/code/' + code, { headers })
  await api(`/messaging/notify/config-var/batch/${config.id}`, { headers, method: 'POST', data: [
    { varName: 'Value', varCode: 'value', dataType: 'STRING', required: 1, sortOrder: 1 },
  ] })
  for (const channel of ['site', 'email']) await api('/messaging/notify/channel-template', { headers, method: 'POST', data: {
    configId: config.id, channel, status: 0, titleTemplate: 'Feature ${value}', contentTemplate: 'Completed ${value}',
    ...(channel === 'email' ? { channelAccountId: saved.id } : {}),
  } })
  const referenced = await send(`/messaging/notify/channel-account/${saved.id}`, { headers, method: 'DELETE' })
  assert.notEqual(Number(referenced.body.code), 200)

  if (mode === 'gateway') {
    const internal = async (variables, businessKey) => {
      const path = '/messaging/internal/notify/user', timestamp = String(Date.now())
      const signature = createHmac('sha256', Buffer.from(process.env.CORE_JWT_SECRET, 'base64'))
        .update([timestamp, 'POST', path, 'system', '', '', '', ''].join('\n')).digest('base64url')
      return api(path, { base: process.env.CORE_MESSAGING_URI, method: 'POST', headers: {
        'X-Internal-Service': 'system', 'X-Internal-Timestamp': timestamp, 'X-Internal-Signature': signature,
      }, data: { configCode: code, userId: admin.id, tenantId: admin.tenantId ?? 1,
        email: 'receiver@example.invalid', variables, businessKey } })
    }
    assert.equal((await internal({}, 'missing')).site, false)
    const sent = await internal({ value: 'DELIVERED' }, 'once')
    assert.equal(sent.site, true); assert.equal(sent.email, true)
    assert.equal((await internal({ value: 'DELIVERED' }, 'once')).site, true)
    assert.equal(messages.length, 2, 'Repeated business key sends email once')
    let notices = (await api('/messaging/notification/list', { headers })).records.filter(x => x.configCode === code)
    assert.equal(notices.length, 1, 'Repeated business key persists site notification once')
    const notice = notices[0]
    assert.equal(notice.title, 'Feature DELIVERED')
    assert.equal(notice.isRead, 0)
    await api('/messaging/notification/read/' + notice.id, { headers, method: 'PUT' })
    assert.ok((await api('/messaging/notification/list?isRead=1', { headers })).records.some(x => x.id === notice.id))
    await api('/messaging/notification/read/all', { headers, method: 'PUT' })
    assert.equal(await api('/messaging/notification/unread/count', { headers }), 0)
    const deliveries = (await api('/messaging/notify/delivery/page?configCode=' + code, { headers })).records
    assert.equal(deliveries.filter(x => x.configCode === code && x.status === 'SUCCESS').length, 2)
    await api('/messaging/notification/' + notice.id, { headers, method: 'DELETE' })
    notices = (await api('/messaging/notification/list', { headers })).records.filter(x => x.configCode === code)
    assert.equal(notices.length, 0)
    console.log('PASS: signed internal dispatch, required variables, rendered site/email, deduplication, delivery history, read/all/delete')
  }
  await api('/messaging/notify/config/' + config.id, { headers, method: 'DELETE' })
  assert.deepEqual(await api('/messaging/notify/channel-template/config/' + config.id, { headers }), [])
  await api('/messaging/notify/channel-account/' + saved.id, { headers, method: 'DELETE' })
  console.log('PASS: channel account create, masked/blank-secret editing, local SMTP delivery, referenced deletion guard and cleanup')
} finally {
  for (const socket of sockets) socket.destroy()
  await new Promise(resolve => smtp.close(resolve))
}
