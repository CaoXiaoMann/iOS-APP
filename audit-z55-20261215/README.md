# 泰语单词卡正式版审查代码（Z58 已上线，2026-12-15 同步）

线上正式站 https://taiyu-cards.pages.dev 为 Z58（manifest 20261215-58，deployment e3c6e443-e2f8-4768-97d3-92d435b8d05b，2026-12-15 14:15 部署）；code/index.html 为已部署 Z58 正式版（sha256 be907154818d55ba8188599bee764730bdc4a2c94e47c7ca5cbd744bda7ddcaa），code/assets/engine.js 为 Z58 引擎（sha256 a63097a8f83f02bf999330d0ff01229ec5389570612f3f71239e526dbb36d869），与线上逐字节一致。App 走热更新，未打包。

- code/：正式版全部代码（index.html 已部署版、assets 数据/引擎/字形、Pages 同地址代理、headers/routes、changelog Z58）。音频 15913 个文件未入仓，用正式站探针核。
- backend/worker.js：现行正式 Worker。在线按设备去重为测试已验候选，未上正式。
- docs/：全部功能审计与记录。Z58 上线记录见 docs/Z58上线记录-20261215.md。
