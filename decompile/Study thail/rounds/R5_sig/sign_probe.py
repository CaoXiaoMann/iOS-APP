#!/usr/bin/env python3
"""
StudyThai.ai iOS 1.0.16 — 请求签名算法实测探针 (R5 · B5)

用途：用 Info.plist 中的 StudyThaiSignatureSecretIOSV1 对 **只读 GET** 加签，
      逐一试验原生 sign() 的候选实现（密钥形态 × 输出编码），观察服务端响应，
      从而确认原生模块 StudyThaiSignature 的算法。

限制（自限）：仅 GET、不登录、不带 Authorization、不写任何数据、总请求数 <= 10、间隔 1s。

用法:
  python3 sign_probe.py                # 按候选表依次试探（默认）
  python3 sign_probe.py --variant A    # 只试一个候选
  python3 sign_probe.py --dry          # 只打印 canonical 串与签名，不发请求
"""
import argparse, base64, hashlib, hmac, json, os, plistlib, secrets, subprocess, sys, time

APP = '/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app'
PLIST = os.path.join(APP, 'Info.plist')
OUTDIR = os.path.dirname(os.path.abspath(__file__))
PROBES = os.path.join(OUTDIR, 'probes')
BASE = 'https://studythai.ai'

EMPTY_BODY_SHA256_HEX = ('e3b0c44298fc1c149afbf4c8996fb924'
                         '27ae41e4649b934ca495991b7852b855')

# ---------------------------------------------------------------- plist 数据
def load_app_meta():
    d = plistlib.load(open(PLIST, 'rb'))
    secret = d.get('StudyThaiSignatureSecretIOSV1') or ''
    ver = d.get('CFBundleShortVersionString') or 'unknown'
    build = str(d.get('CFBundleVersion') or 'unknown')
    return secret, ver, build

# ---------------------------------------------------------------- canonical 串
def canonicalize_query(pairs):
    """JS: entries 按 (key,value) 升序(纯 < 比较) 后 URLSearchParams.toString()。"""
    def enc(s):
        # application/x-www-form-urlencoded 序列化（URLSearchParams）
        out = []
        for b in s.encode('utf-8'):
            c = chr(b)
            if c == ' ':
                out.append('+')
            elif c.isalnum() and b < 128 or c in '*-._':
                out.append(c)
            else:
                out.append('%%%02X' % b)
        return ''.join(out)
    items = sorted(pairs, key=lambda kv: (kv[0], kv[1]))
    return '&'.join('%s=%s' % (enc(k), enc(v)) for k, v in items)

def build_canonical(method, pathname, query_pairs, ts_ms, nonce,
                    body='', platform='ios', app_version='1.0.16', build='258',
                    key_id='ios:v1'):
    body_hash = hashlib.sha256(body.encode('utf-8')).hexdigest() if body else EMPTY_BODY_SHA256_HEX
    lines = [
        'v1',
        method.upper(),
        pathname,
        canonicalize_query(query_pairs),
        str(ts_ms),
        nonce,
        body_hash,
        platform,
        app_version,
        build,
        key_id,
    ]
    return '\n'.join(lines)

# ---------------------------------------------------------------- 候选算法
def sign_variant(variant, secret, canonical):
    """返回 X-App-Signature 值。"""
    key_hex = bytes.fromhex(secret)          # 32 字节：把 64 hex 当密钥材料解码
    key_utf8 = secret.encode('utf-8')        # 64 字节：直接拿 hex 字符串当密钥
    msg = canonical.encode('utf-8')
    mac = {
        'hexkey': lambda: hmac.new(key_hex, msg, hashlib.sha256).digest(),
        'utf8key': lambda: hmac.new(key_utf8, msg, hashlib.sha256).digest(),
    }
    if variant == 'A':      # 原生最可能：hex 解码密钥 + 小写 hex 输出
        return hmac.new(key_hex, msg, hashlib.sha256).hexdigest()
    if variant == 'B':      # ASCII(secret) 作密钥 + 小写 hex
        return hmac.new(key_utf8, msg, hashlib.sha256).hexdigest()
    if variant == 'C':      # hex 密钥 + 标准 base64
        return base64.b64encode(mac['hexkey']()).decode()
    if variant == 'D':      # ASCII 密钥 + base64
        return base64.b64encode(mac['utf8key']()).decode()
    if variant == 'E':      # hex 密钥 + 大写 hex
        return hmac.new(key_hex, msg, hashlib.sha256).hexdigest().upper()
    if variant == 'F':      # hex 密钥 + base64url 无填充
        return base64.urlsafe_b64encode(mac['hexkey']()).decode().rstrip('=')
    raise SystemExit('unknown variant ' + variant)

VARIANTS = ['A', 'B', 'C', 'D', 'E', 'F']

# ---------------------------------------------------------------- 请求
def do_get(pathname, query_pairs, headers, tag, timeout=25):
    q = canonicalize_query(query_pairs)
    url = BASE + pathname + (('?' + q) if q else '')
    cmd = ['curl', '-sS', '-m', str(timeout), '-D', '-', '-o', '/tmp/_body',
           '-w', '\n__STATUS__%{http_code} __TIME__%{time_total}\n']
    for k, v in headers.items():
        cmd += ['-H', '%s: %s' % (k, v)]
    cmd.append(url)
    p = subprocess.run(cmd, capture_output=True, text=True)
    raw = p.stdout
    body = open('/tmp/_body', 'rb').read().decode('utf-8', 'replace') if os.path.exists('/tmp/_body') else ''
    status = ''
    for line in raw.splitlines():
        if line.startswith('__STATUS__'):
            status = line.split()[0].replace('__STATUS__', '')
    os.makedirs(PROBES, exist_ok=True)
    with open(os.path.join(PROBES, tag + '.txt'), 'w') as f:
        f.write('URL: %s\n' % url)
        for k, v in headers.items():
            f.write('H %s: %s\n' % (k, v))
        f.write('\n--- response headers/status ---\n' + raw + '\n--- body ---\n' + body + '\n')
    return url, status, body.strip()

def build_headers(secret, method, pathname, query_pairs, app_version, build, variant,
                  ts_ms=None):
    ts = ts_ms if ts_ms is not None else int(time.time() * 1000)
    nonce = secrets.token_hex(16)[:24]           # 12 字节 → 24 hex，与 JS 侧一致
    canonical = build_canonical(method, pathname, query_pairs, ts, nonce,
                               app_version=app_version, build=build)
    sig = sign_variant(variant, secret, canonical)
    headers = {
        'X-App-Signature': sig,
        'X-App-Signature-Version': 'v1',
        'X-App-Timestamp': str(ts),
        'X-App-Nonce': nonce,
        'X-App-Platform': 'ios',
        'X-Platform': 'ios',
        'X-App-Version': app_version,
        'X-App-Build': build,
        'X-Build-Number': build,
        'X-App-Key-Id': 'ios:v1',
        'X-App-Request-Source': 'ai-fetch',
        'X-App-Signer-State': 'signed',
        'X-Locale': 'zh-CN',
        'Accept': 'application/json',
        'User-Agent': 'StudyThai/1.0.16 (iPhone; iOS 18.0)',
    }
    return canonical, sig, headers, ts, nonce

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--variant')
    ap.add_argument('--path', default='/api/study/word-lists')
    ap.add_argument('--query', default='', help='k=v&k2=v2')
    ap.add_argument('--max', type=int, default=6)
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()

    secret, app_version, build = load_app_meta()
    pairs = [tuple(kv.split('=', 1)) for kv in a.query.split('&') if '=' in kv]
    variants = [a.variant] if a.variant else VARIANTS[:a.max]
    print('# secret from Info.plist : %s...%s (len=%d)' % (secret[:8], secret[-4:], len(secret)))
    print('# appVersion=%s build=%s' % (app_version, build))
    print('# endpoint = GET %s%s' % (a.path, ('?' + a.query) if a.query else ''))

    if a.dry:
        can, sig, hd, ts, nonce = build_headers(secret, 'GET', a.path, pairs,
                                               app_version, build, variants[0])
        print('--- canonical (%d bytes) ---' % len(can))
        print(can)
        print('--- variant %s signature ---' % variants[0])
        print(sig)
        return

    results = []
    for i, v in enumerate(variants):
        can, sig, hd, ts, nonce = build_headers(secret, 'GET', a.path, pairs,
                                               app_version, build, v)
        url, status, body = do_get(a.path, pairs, hd, 'r5_probe_%s_%s' % (a.path.strip('/').replace('/', '_'), v))
        code = ''
        try:
            j = json.loads(body)
            code = j.get('code') or j.get('error') or ''
        except Exception:
            code = body[:60]
        print('[%d] variant=%s status=%s code=%s body=%s' % (i + 1, v, status, code, body[:160]))
        results.append(dict(variant=v, status=status, code=str(code), body=body[:400],
                            signature=sig, canonical=can))
        if status not in ('403',) or (code and 'INVALID_SIGNATURE' not in str(code)
                                     and 'MISSING_SIGNATURE' not in str(code)):
            print('>>> 签名候选 %s 被服务端接受（响应不再是否定签名类错误）' % v)
            break
        time.sleep(1)
    with open(os.path.join(OUTDIR, 'probe_results.json'), 'w') as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print('# results written to probe_results.json')

if __name__ == '__main__':
    main()
