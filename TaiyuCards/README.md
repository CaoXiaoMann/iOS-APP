# TaiyuCards 泰语单词卡 iOS

2026-12-11 最新版打包。无 Xcode 项目：Swift WKWebView 壳 + GitHub Actions（macos）swiftc 编译，未签名 IPA，自签安装（Sideloadly / AltStore）。

- 本地打包：`Resources/index.html` + `assets/`（数据 core750p、发音引擎、词头烘焙、字体图标），约 20MB，离线可学。
- 音频 15,908 个约 186MB 不打包，`assets/audio/*` 由壳转发正式站 https://taiyu-cards.pages.dev 在线取；查词/反馈/TTS 本就联网。
- 自定义 scheme `taiyu://app/` 伺服包内文件。
- 构建：`.github/workflows/taiyu-cards.yml`，产物 artifact `TaiyuCards-IPA`（TaiyuCards.ipa + TaiyuCards.app.zip）。
- 更新：把新版 index.html/assets 覆盖 `Resources/` 后推送即自动打包。

- App 专属效果（1.0.2）：底部 Tab 玻璃胶囊、选中块弹性滑动，支持按住拖动跨 Tab 松手切换；由 iOS 壳注入，不改网站代码。
