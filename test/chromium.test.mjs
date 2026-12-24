import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromiumLaunch, loadOfflineDocument, windowsBrowserCandidates, withOfflineChromium }
  from '../.agents/skills/kh-html-explainer/scripts/mermaid-chromium.mjs';

const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const local = 'D:\\Users\\開発 担当\\AppData\\Local';

test('looks for Windows Chrome and Edge in machine and user installs, including 32-bit Program Files', () => {
  const candidates = windowsBrowserCandidates({
    ProgramW6432: 'C:\\Program Files', ProgramFiles: 'C:\\Program Files',
    'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: local,
  });
  assert.equal(candidates[0], chrome);
  assert.ok(candidates.includes(edge));
  assert.ok(candidates.includes(local + '\\Google\\Chrome\\Application\\chrome.exe'));
  assert.ok(candidates.includes(local + '\\Microsoft\\Edge\\Application\\msedge.exe'));
  assert.equal(new Set(candidates).size, candidates.length);
  assert.deepEqual(windowsBrowserCandidates({ ProgramFiles: '\\\\server\\apps', PATH: '.;C:\\tools' }), []);
});

test('an explicit Windows executable wins, without shell, relative or UNC paths', () => {
  const candidates = path => windowsBrowserCandidates({ KH_HTML_EXPLAINER_CHROMIUM: path, ProgramFiles: 'C:\\Apps' });
  assert.deepEqual(candidates(edge), [edge]);
  for (const path of ['chrome.exe', 'C:chrome.exe', '\\\\server\\share\\chrome.exe', 'C:\\run.cmd', chrome + ' --flag']) {
    assert.throws(() => candidates(path), /絶対パス/);
  }
});

test('starts Windows browsers directly with an isolated profile, pipe and sandbox, without proxy credentials', () => {
  const profile = local + '\\Temp\\kh-mermaid-123';
  const env = {
    SystemRoot: 'C:\\Windows', LOCALAPPDATA: local, TEMP: local + '\\Temp',
    KH_HTML_EXPLAINER_CHROMIUM_NO_SANDBOX: '1', HTTPS_PROXY: 'private', AWS_SECRET_ACCESS_KEY: 'private',
  };
  for (const executable of [chrome, edge]) {
    const { command, args, options } = chromiumLaunch(executable, profile, { platform: 'win32', env });
    assert.equal(command, executable);
    assert.ok(!options.shell);
    assert.deepEqual(options.env, { SystemRoot: env.SystemRoot, LOCALAPPDATA: local, TEMP: env.TEMP });
    assert.deepEqual(options.stdio.slice(3), ['pipe', 'pipe']);
    for (const flag of ['--user-data-dir=' + profile, '--remote-debugging-pipe', '--disable-background-networking',
      '--disable-extensions', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank']) {
      assert.ok(args.includes(flag), flag);
    }
    assert.ok(!args.some(arg => /^--(no-sandbox|remote-debugging-port|disable-web-security)\b/.test(arg)));
  }
});

test('keeps OS network filters on macOS and Linux and rejects unknown platforms', () => {
  const launch = (platform, arch) => chromiumLaunch('/browser', '/tmp/profile', { platform, arch, env: {} });
  const mac = launch('darwin', 'arm64');
  assert.equal(mac.command, '/usr/bin/sandbox-exec');
  assert.match(mac.args[1], /\(deny network\*\)/);
  for (const arch of ['x64', 'arm64']) {
    const linux = launch('linux', arch);
    assert.equal(linux.command, 'python3');
    assert.match(linux.args[3], /seccomp_load/);
  }
  assert.throws(() => launch('linux', 'ia32'), /Linux/);
  assert.throws(() => launch('unknown', 'x64'), /Windows/);
});

test('sends no document if CDP rejects a control or the page cannot confirm offline mode', async () => {
  const block = 'Network.setBlockedURLs';
  const offline = 'Network.emulateNetworkConditions';
  for (const failure of [block, offline, true, undefined, false]) {
    const calls = [];
    const page = async (method, params) => {
      calls.push(method);
      if (method === block) assert.deepEqual(params.urls, ['*']);
      if (method === offline) assert.equal(params.offline, true);
      if (failure === method) throw new Error('CDP rejected ' + method);
      if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main' } } };
      if (method === 'Page.setDocumentContent') assert.deepEqual(params, { frameId: 'main', html: 'private' });
    };
    const evaluate = async expression => {
      assert.equal(expression, 'navigator.onLine');
      assert.deepEqual(calls, ['Page.enable', 'Network.enable', block, offline]);
      return failure;
    };
    const load = loadOfflineDocument(page, evaluate, 'private');
    if (failure === false) {
      await load;
      assert.equal(calls.at(-1), 'Page.setDocumentContent');
    } else {
      await assert.rejects(load, /CDP rejected|オフラインに設定できません/);
      assert.ok(!calls.includes('Page.setDocumentContent'));
    }
  }
});

test('a CRLF checkout keeps the HTML and CSP hashes identical to an LF checkout', t => {
  const dir = mkdtempSync(join(tmpdir(), 'kh crlf-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../.agents/skills/kh-html-explainer/dist/render.mjs', import.meta.url));
  const source = readFileSync(cli, 'utf8').replaceAll('\r\n', '\n');
  const input = join(dir, '日本語 原稿.md');
  writeFileSync(input, '# 表示確認\r\n\r\n## 目的\r\n\r\n操作の確認。\r\n');
  const documents = ['\n', '\r\n'].map((eol, index) => {
    const script = join(dir, index + '.mjs');
    const output = join(dir, index + '.html');
    writeFileSync(script, source.replaceAll('\n', eol));
    const result = spawnSync(process.execPath, [script, '--offline', input, output], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const html = readFileSync(output, 'utf8').replaceAll('\r\n', '\n');
    for (const tag of ['style', 'script']) {
      const content = html.split('<' + tag + '>')[1].split('</' + tag + '>')[0];
      const digest = createHash('sha256').update(content).digest('base64');
      assert.ok(html.includes(tag + "-src 'sha256-" + digest + "'"), tag);
    }
    return html;
  });
  assert.equal(documents[0], documents[1]);
});

test('the drawing page is offline before rendering and disallows external resources', {
  skip: process.env.KH_HTML_EXPLAINER_TEST_MERMAID !== '1' && 'enable with KH_HTML_EXPLAINER_TEST_MERMAID=1',
}, async () => {
  const [online, address, csp] = await withOfflineChromium(evaluate =>
    evaluate('[navigator.onLine, location.href, document.querySelector("meta[http-equiv]").content]'));
  assert.equal(online, false);
  assert.equal(address, 'about:blank');
  assert.match(csp, /default-src 'none'/);
});
