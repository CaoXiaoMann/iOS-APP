# 泰语单词卡正式版审查代码（Z57 已上线，2026-12-15 同步）

线上正式站 https://taiyu-cards.pages.dev 为 Z57（manifest 20261215-57，deployment 4a2d4146-f70d-4984-a8e5-35d97251a762，2026-12-15 13:28 部署）；code/index.html 为已部署 Z57 正式版（sha256 8a900182acd5491e724942461853c7a55f7382b786db63d5d1c2f5f073dbd8d2），与线上首页逐字节一致。App 走热更新，未打包。

- code/：正式版全部代码（index.html 已部署版、assets 数据/引擎/字形、Pages 同地址代理、headers/routes、changelog Z57）。音频 15913 个文件未入仓，用正式站探针核。
- backend/worker.js：现行正式 Worker。在线按设备去重为测试已验候选，未上正式。
- docs/：全部功能审计与记录。Z57 上线记录见 docs/Z57上线记录-20261215.md。
