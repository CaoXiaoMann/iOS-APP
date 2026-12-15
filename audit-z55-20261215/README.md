# 泰语单词卡正式版审查代码（Z57 候选，2026-12-15 更新）

线上正式站 https://taiyu-cards.pages.dev 为 Z56（manifest 20261215-56）；code/index.html 为 Z57 候选（Z56 + 全站滑块 + 开屏动画 + 打错震动修复），等站长审核通过后再推热更新，未部署、未打包。

- code/：正式版全部代码（index.html 候选、assets 数据/引擎/字形、Pages 同地址代理、headers/routes、changelog）。音频 15913 个文件未入仓，用正式站探针核。
- backend/worker.js：现行正式 Worker。在线按设备去重为测试已验候选，未上正式。
- docs/：全部功能审计与记录。本次重点 docs/滑块开屏震动候选审计-20261215.md（滑块全界面清单、开屏、打错不震根因与修复、审计教训复查项）。
