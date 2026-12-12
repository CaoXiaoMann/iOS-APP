# HeiliaoClean

独立小 App（Swift WKWebView 壳，无 Xcode 项目，未签名 IPA 自签）。

- `Sources/main.swift` 壳代码；`Info.plist` 版本与权限；`AppIcon.png` 图标。
- 打包流程以仓库根 `.github/workflows/build.yml` 为准（只有放在 `.github/workflows/` 的 workflow 才会被 Actions 执行）；本目录原来那份重复的 `build.yml` 已删除，避免改错文件。
