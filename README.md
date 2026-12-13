# iOS-APP

iOS App 代码仓库（现行打包仓，公开仓库：标准 runner 免费打包；已审计无密钥无令牌。注意 HeiliaoClean 也在本仓一并公开）。

## 目录分类

- `TaiyuCards/`：泰语单词卡 App（WKWebView 壳 + 原生 Tab，`Resources/` 为网站最新版，`Assets.xcassets/` 为深浅 App 图标）。与 XiaoMan-Core 仓库 `thai-cards/iOS-APP/` 是同一原生壳的两处同步副本，改原生壳两边一起同步；网页源码准版在 XiaoMan-Core `thai-cards/iOS-Web/`。
- `HeiliaoClean/`：其他 App 项目，说明见其 README。
- `.github/workflows/`：打包流程（`taiyu-cards.yml` 打包泰语单词卡 IPA，未签名需自签；`build.yml` 打包 HeiliaoClean）。只有放在这里的 workflow 才会被 Actions 执行。

## 相关

- 网站代码与资料在 `CaoXiaoMann/XiaoMan-Core` 的 `thai-cards/`。
- 正式站：https://taiyu-cards.pages.dev
