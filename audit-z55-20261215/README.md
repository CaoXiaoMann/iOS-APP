# 泰语单词卡正式版审查代码（Z56 候选，2026-12-15 更新）

线上正式站 https://taiyu-cards.pages.dev 仍 Z55（manifest 20261215-55）；code/ 为 Z56 候选（manifest 20261215-56），Cloudflare 429 未部署，12:00 再试。App 热更新不打包。

- code/：正式版全部代码（index.html、assets 数据/引擎/字形、Pages 同地址代理、headers/routes、changelog）。音频 15913 个文件未入仓，用正式站探针核。
- backend/worker.js：现行正式 Worker（反馈/在线/日活/时长）。在线按设备去重为测试环境已验候选，未上正式，见 docs/在线人数按设备测试验证-20261215.md。
- docs/：全部功能审计、Z55/Z56 记录、待上线、排查、字号、发音与后台记录。
- 新增审查重点：docs/正式版Z56审查新增项-20261215.md（升级检查、练字完成页易错提示、练字纠错、练字打错震动方案、在线按设备）。
