# R5 · B5 路 — 原生签名模块 `StudyThaiSignature` 算法逆向 + 线上实测

- 目标二进制：`/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/StudyThai`
  （Mach-O 64-bit arm64, PIE, `vmaddr base = 0x100000000`，`__text = 0x100004000..0x100bd54a0`，未加密）
- 工具：`python3` + `capstone 5.0.7`（pip，无 llvm-objdump/otool；`nm`/`objdump` 不支持 Mach-O）、自写 Mach-O 解析脚本（见 `tools/`）
- 线上实测：**只读 GET，7 个请求（1 健康检查 + 6 次加签探测），间隔 1 s，无 Authorization、无登录、无写操作**
- 结论一句话：**`X-App-Signature = lowercase_hex( HMAC-SHA256( key = UTF-8 字节(Info.plist 里那 64 个 hex 字符本身，未 hex 解码), msg = 11 段 canonical 串 ) )`** —— 实测通过（`GET /api/study/due-count?currentWordListId=test` → **200 `{"count":0}`**）。

---

## 1. 最终算法（已实测确证）

```
secret  = Info.plist["StudyThaiSignatureSecretIOSV1"]         // 64 字符 hex 字符串（随包明文下发）
key     = secret.utf8 字节                                     // = ASCII 64 bytes，直接当 HMAC 密钥，★不做 hex 解码
canonical = 11 段，'\n' 连接（JS 侧 buildCanonicalSignaturePayload，R2 契约 §4.2）:
v1
GET
/api/study/due-count
currentWordListId=test
1797491881055
0b48bfb1572169e03b7ad749
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
ios
1.0.16
258
ios:v1

sig     = lower_hex( HMAC-SHA256(key, canonical.utf8) )        // 64 字符，小写
header  = X-App-Signature: <sig>
```

要点：
1. **不是 hex 解码后的 32 字节密钥**（该候选实测 403 `INVALID_SIGNATURE`，见 §3）。
2. **不是 base64**，是**小写十六进制**（`String(format: "%02x", byte)` 逐字节 + `joined(separator:"")`，见 §2.4；base64 候选实测 403）。
3. 输出恰好 64 字符（32 字节 MAC × 2 hex）。
4. 报文内容（body hash）走 JS 侧的 `native.sha256Hex()`；本路只用空 body 的 `EMPTY_BODY_SHA256_HEX`（与 JS 常量逐字一致）。
5. key 长度恰为 SHA-256 块长 64 字节，故 HMAC 内层直接使用该 64 字节（不涉及 key 压缩），实现时用任意标准 HMAC 库即可。

---

## 2. 原生侧证据链（地址均为 vmaddr / 运行时偏移）

> 主二进制符号表被裁剪（`LC_SYMTAB` 仅 6,200 个符号，无本地 Swift 符号），因此采用：
> ① `__cstring` 字面量定位 → ② ADRP+ADD / ADRP+LDR 全 `__text` 交叉引用扫描（`tools/xref.py`）→
> ③ Capstone 反汇编（`tools/armdis.py`）→ ④ 解析 `LC_DYLD_CHAINED_FIXUPS`（imports_format=3, ADDEND64, 16 字节/项）
> 还原 `stub → 导入符号`（`tools/binds.py`，解析出 3,144 个桩）。

### 2.1 Expo 模块定义（函数注册）
`0x100afb670` 是 Swift `StudyThaiSignatureModule` 的模块定义函数（class `_TtC18StudyThaiSignature24StudyThaiSignatureModule`，B 路已定位 `__objc_classlist` @ `0x1010d1210`）：

| 指令 | 含义 |
|---|---|
| `0x100afb6fc  mov w0, #0x6973` / `0x100afb700 movk w0, #0x6e67, lsl #16` | 4 字节小字符串 `"sign"`（0x6e676973，小端）→ `Function("sign")` |
| `0x100afb6e4  adrp x2, #0x100afb000` / `0x100afb6e8 add x2, x2, #0x834` | 传入闭包函数 `0x100afb834`（即 `sign` 的实现体） |
| `0x100afb708..0x100afb714  bl 0x10020e8f4` | Expo `Function` 构造（binder） |

### 2.2 `sign()` 实现体 `0x100afb834`
```
0x100afb850 ldp x23,x24,[x0]        ; 取参数缓冲 → canonical payload 的 Swift String(ptr, flags)
0x100afb858 bl  0x100afb980         ; ← getSecret()
0x100afb85c cbz x1, 0x100afb8cc     ; 密钥缺失 → 抛错分支
0x100afb87c..0x100afb888 bl 0x100afc484  ; ← 核心: signPayload(payload, secret) -> String
0x100afb8ac..0x100afb8b4 blr x8     ; 把结果交给 Expo 的返回回调
```
抛错分支（`0x100afb8cc..0x100afb900`）引用两处字面量：
- `0x100e7f050 "SIGNATURE_SECRET_MISSING"`（错误 code）
- `0x100e7f070 "iOS release binary missing signing secret — built without SIGNATURE_ROOT_SECRET"`（错误消息）

→ 与 JS 侧 `signature_secret_missing` 埋点、`code === 'SIGNATURE_SECRET_MISSING'` 判定完全对齐。

### 2.3 密钥读取 `getSecret()` = `0x100afb980`
| 地址 | 证据 |
|---|---|
| `0x100afb990..0x100afba08` | 走 ObjC 桩（`0x100bf2b00`/`0x100bf43c0`）读 `Bundle.main.infoDictionary` 的键 |
| 字面量 `0x100e7eff0 "StudyThaiSignatureSecretIOSV1"` | xref `0x100afb654`（getter）、`0x100afb8xx` 区 | 
| 字面量 `0x100e7f010 "SIGNATURE_SECRET_IOS_V1"` | xref `0x100afbadc` → 环境变量回退 #1（`ProcessInfo.environment`） |
| 字面量 `0x100e7f030 "SECRET_KEY_IOS_V1"` | xref `0x100afbb9c` → 环境变量回退 #2 |
| 返回 `(x0,x1)` = 原始 Swift String | 只做「非空」检查（`cbz x8` 空串判定），**没有任何 hex 解码/校验**（该函数内无 `'0'..'9'/'a'..'f'` 字符比较，也没有对 64 长度或奇偶的断言） |

优先级：Info.plist `StudyThaiSignatureSecretIOSV1` → env `SIGNATURE_SECRET_IOS_V1` → env `SECRET_KEY_IOS_V1` → 否则抛 `SIGNATURE_SECRET_MISSING`。

### 2.4 核心签名 `signPayload(payload, secret)` = `0x100afc484`
参数：`(x0,x1) = String payload`，`(x2,x3) = String secret`；返回 `String`（`0x100afc7a8` 前把 `x20/x25` 作为结果返回）。

| 地址 | 指令 | 解析结论 |
|---|---|---|
| `0x100afc4f8` | `bl 0x100bd8e84` | `CryptoKit.SymmetricKey.Ma`（类型元数据） |
| `0x100afc5e0` | `bl 0x1000d8928` | secret 字符串 → 字节缓冲（`String.utf8` 路径，非 hex 解析） |
| `0x100afc604/0x100afc60c` | `ldr x1,[0x100fd2d68]` `ldr x2,[0x100fd2d58]` | 泛型实参元数据 + witness（ContiguousBytes） |
| **`0x100afc61c`** | **`bl 0x100bd8e60`** | **`_$s9CryptoKit12SymmetricKeyV4dataACx_tc10Foundation15ContiguousBytesRzlufC` = `SymmetricKey(data:)`** ← 密钥 = secret 字符串自身的字节；**这就是「未 hex 解码」的代码级原因** |
| `0x100afc6b8` | `bl 0x100bd8f74` | `CryptoKit.SHA256.Ma`（`HMAC<SHA256>` 的 HashFunction 实参；`0x100bd8f68` = `SHA256.init()`） |
| `0x100afc6d8` | `bl 0x1000070ec` | 泛型元数据访问器（`HMAC<SHA256>`；引用 `0x1010a5e60` 处的 mangled-name 引用 + `__DATA_CONST` witness） |
| **`0x100afc704`** | **`bl 0x100bd8f50`** | **`_$s9CryptoKit4HMACV18authenticationCode3for5usingAA020HashedAuthenticationE0VyxGqd___AA12SymmetricKeyVt10Foundation12DataProtocolRd__lFZ` = `HMAC.authenticationCode(for:using:)`**（`x0` = payload 字节、`x8` 间接返回 32 字节 MAC） |
| `0x100afc718` | `bl 0x100afbc20` | 32 字节 MAC → 十六进制字符串数组（见 2.5） |
| `0x100afc774` | `bl 0x100bd91a8` | `Sequence.joined(separator:)`（`_$sSKsSS7ElementRtzrlE6joined9separatorS2S_tF`）→ 拼成最终 64 字符串 |

### 2.5 输出编码 `hexEncode(bytes)` = `0x100afbc20`
关键指令（**小写 hex 的直接证据**）：
```
0x100afbd4c ldrb w20, [x28, x19]        ; 逐字节取 MAC
0x100afbd94 mov  w0, #0x3025            ; '%' '0'  ┐
0x100afbd98 movk w0, #0x7832, lsl #16   ; '2' 'x'  ┘ → 小字符串 "%02x"
0x100afbd9c mov  x1, #-0x1c00000000000000
0x100afbda0 bl   0x100bd928c            ; _$sSS10FoundationE6format_S2Sh_s7CVarArg_pdtcfC = String(format:arguments:)
...
0x100afbdcc b.ne 0x100afbd3c            ; 循环直到所有字节处理完
```
`%02x` = **小写**两位十六进制；随后 `joined(separator: "")`（2.4 末行）。
`sha256Hex` 的同名实现同样复用这个 hex 编码器（闭包 `0x100afb920` → `0x100afc818`，与 `sign` 同区），因此 JS 侧 `EMPTY_BODY_SHA256_HEX` 也是小写 hex，二者一致。

### 2.6 未确证项
- 原生二进制里**只找到字面量 `"sign"`**；`"sha256Hex"` 在主体二进制与 3 个 Framework（React / ReactNativeDependencies / hermesvm）中作为 C 字符串与 UTF-16 串**均不存在**（`__cstring` 全文搜索）。而 JS 侧 `isNativeSignatureModule` 要求 `sign` 与 `sha256Hex` 都是函数（`decompiled.js` 799692~799718）。
  → 标记 **未确证**：`sha256Hex` 要么由运行时拼接/动态方式暴露（无法静态定位），要么 JS 侧该分支在 iOS 上实际未走（`sha256Hex` 调用点共 2 处：799712 判定、799948 取 body hash，空 body 时不会走到）。**不影响本路结论**（我们只依赖 `sign()`，且空 body 的 body hash 用 JS 常量，实测通过）。
- `HMAC<SHA256>` 的 Swift 泛型实参由 `0x100afc6b8/0x100afc6d8` 的元数据调用给出，静态未逐字打印出 `SHA256` 的 witness；但 `SHA256.Ma` 桩 + `HMAC.authenticationCode` 桩 + 32 字节输出 + 实测匹配 = 强证据。

---

## 3. 线上实测（只读 GET / 无凭据 / 7 请求 / 间隔 1s）

脚本：`decomp/R5_sig/sign_probe.py`；原始报文：`decomp/R5_sig/probes/*.txt`、`probe_results.json`。

候选实现（`--variant`）：
| 编号 | 密钥材料 | 输出编码 |
|---|---|---|
| A | `hex_decode(secret)` = 32 字节 | 小写 hex |
| **B** | **`secret.utf8` = 64 字节 ASCII** | **小写 hex** |
| C | `hex_decode(secret)` | 标准 base64 |
| D | `secret.utf8` | 标准 base64 |
| E | `hex_decode(secret)` | 大写 hex |
| F | `hex_decode(secret)` | base64url 无填充 |

实测结果：

| # | 请求 | 候选 | HTTP | 响应体 | 判定 |
|---|---|---|---|---|---|
| 1 | `GET /api/health` | —（未加签，连通性/对时） | **200** | `{"status":"ok","timestamp":1797491702225,"version":"1.0.0"}` | 服务器与本机时间一致（差 < 1 s） |
| 2 | `GET /api/study/word-lists` | A（hex 解码密钥 + hex） | 403 | `{"error":"INVALID_SIGNATURE","code":"INVALID_SIGNATURE"}` | ✗ 密钥形态错 |
| 3 | `GET /api/study/word-lists` | **B（ASCII 密钥 + hex）** | **401** | `{"error":"请先登录","code":"UNAUTHORIZED"}` | ✓ 签名通过（轮子已到鉴权层） |
| 4 | `GET /api/study/due-count?currentWordListId=test` | **B** | **200** | `{"count":0}` | ✓✓ **签名通过并返回业务数据** |
| 5 | `GET /api/study/session/v3?mode=learn&locale=zh&currentWordListId=test` | **B** | **401** | `{"error":"请先登录"}` | ✓（带 query 的 canonical 排序也正确） |
| 6 | `GET /api/study/due-count?currentWordListId=test` | A | 403 | `INVALID_SIGNATURE` | ✗ 反向对照 |
| 7 | `GET /api/study/due-count?currentWordListId=test` | C | 403 | `INVALID_SIGNATURE` | ✗ 输出编码非 base64 |

结论：
- 未加签 → `403 MISSING_SIGNATURE_HEADERS`（R2 路结论）；**加签后变为 401 / 200**，说明 11 段 canonical 串 + 7 个签名头 + 服务端时钟窗口全部正确，**唯一变量是 HMAC 的密钥形态与输出编码**，而 B 唯一命中。
- 响应头仍为 Cloudflare + Next.js（`vary: rsc, next-router-state-tree...`、`cf-ray`），与 R2 一致。
- 附带发现：`GET /api/study/due-count?currentWordListId=<任意不存在值>` 在**无会话**时也返回 `200 {"count":0}` —— 该端点签名通过后不强制会话（服务端按 `currentWordListId` 查不到词书即回落 0）。属于鉴权面观察，本轮未做进一步探测。

---

## 4. 复现（可直接跑）

```bash
cd /var/minis/workspace/StudyThai/decomp/R5_sig
python3 sign_probe.py --dry --path /api/study/word-lists          # 只看 canonical 串
python3 sign_probe.py --variant B --path /api/study/due-count --query 'currentWordListId=test'
# → [1] variant=B status=200 code= body={"count":0}
```

最小 Python 签名函数（与原生等价）：
```python
import hmac, hashlib, time, secrets
SECRET = '452e039de1eff05bc6252ed42d21df02fb40f9f709846a31c704b11d420b4e1b'  # Info.plist
EMPTY_BODY_SHA256_HEX = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

def sign(method, pathname, canonical_query, ts_ms, nonce, body='',
         app_version='1.0.16', build='258', platform='ios'):
    body_hash = hashlib.sha256(body.encode()).hexdigest() if body else EMPTY_BODY_SHA256_HEX
    canonical = '\n'.join(['v1', method.upper(), pathname, canonical_query, str(ts_ms),
                           nonce, body_hash, platform, app_version, build,
                           platform + ':v1'])
    return hmac.new(SECRET.encode('utf-8'), canonical.encode('utf-8'),
                    hashlib.sha256).hexdigest(), canonical

ts = int(time.time() * 1000); nonce = secrets.token_hex(16)[:24]
sig, can = sign('GET', '/api/study/due-count', 'currentWordListId=test', ts, nonce)
# headers: X-App-Signature: sig / X-App-Signature-Version: v1 / X-App-Timestamp: ts
#          X-App-Nonce: nonce / X-App-Platform+X-Platform: ios / X-App-Version: 1.0.16
#          X-App-Build+X-Build-Number: 258 / X-App-Key-Id: ios:v1
#          X-App-Request-Source: ai-fetch / X-App-Signer-State: signed
```

---

## 5. 产出清单

| 文件 | 说明 |
|---|---|
| `decomp/R5_sig/SIGNATURE_NATIVE.md` | 本报告 |
| `decomp/R5_sig/sign_probe.py` | 签名/实测脚本（A~F 候选、`--dry`、只读 GET、间隔 1s） |
| `decomp/R5_sig/probe_results.json`、`probes/*.txt` | 实测原始记录（含请求头、响应头、响应体） |
| `decomp/R5_sig/tools/macho_symtab.py` | Mach-O LC_SYMTAB / 段表解析 |
| `decomp/R5_sig/tools/xref.py` | 字符串定位 + 全 `__text` ADRP 交叉引用扫描 |
| `decomp/R5_sig/tools/armdis.py` | arm64 Capstone 反汇编（带字面量注解） |
| `decomp/R5_sig/tools/binds.py` | `LC_DYLD_CHAINED_FIXUPS` 解析 → `stub → 导入符号` 映射（3,144 桩） |
| `shared/R5_sig.md` | 汇总版（供其它路/汇总文档引用） |

## 6. 对 R2 契约 §6 待解的回应
- **§6.4「原生 `sign()` 的输出格式（hex / base64、HMAC 还是 Ed25519/HMAC-SHA256）」→ 已解决**：
  HMAC-SHA256（CryptoKit），密钥 = Info.plist 密钥字符串的 UTF-8 字节（64 字节 ASCII，**不 hex 解码**），输出 = **32 字节 MAC 的小写十六进制**（64 字符）。与 Ed25519/ECDSA 无关（`Curve25519.Signing` 桩存在于二进制但属于其它模块/依赖，本路径未调用）。
- 其余待解项（wordEntries 字段、learned.entries 字段名等）需真机抓包，不在本路范围。
