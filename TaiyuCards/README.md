# TaiyuCards 泰语单词卡 iOS

当前 App 1.0.35 (36)，包内正式内容版本 20261213-38（2026-12-13）。无 Xcode 项目：Swift WKWebView 壳 + GitHub Actions（macos）swiftc 编译，未签名 IPA，自签安装（Sideloadly / AltStore）。

- 本地打包：`Resources/index.html` + `assets/`（数据 core750r、发音引擎、词头烘焙、字体图标），离线可学。`Resources/` 与 XiaoMan-Core `thai-cards/iOS-Web/` 同步，网页准版在那边。
- 音频不打包，`assets/audio/*` 由壳转发正式站 https://taiyu-cards.pages.dev 在线取（情景敬语音频走 taiyu-audio）；查词/反馈/TTS 本就联网。
- 自定义 scheme `taiyu://app/` 伺服包内文件；内容联网更新从正式站拉新版 index/assets，改网页不用打包，只有原生壳改动才打包。
- 原生音频通道：App 内发音走原生 AVAudioPlayer（.playback + .mixWithOthers），静音键开着也出声、不触发灵动岛/锁屏播放条；浏览器端走 Web Audio + ambient。设置页「诊断日志」默认关闭，手动开启才抓日志。
- 构建：`.github/workflows/taiyu-cards.yml`，产物 artifact `TaiyuCards-IPA`（TaiyuCards.ipa + TaiyuCards.app.zip）。
- 更新：把新版 index.html/assets 覆盖 `Resources/`、原生壳改 `Sources/main.swift` 后推送；本目录与 XiaoMan-Core `thai-cards/iOS-APP/` 同步留档。
