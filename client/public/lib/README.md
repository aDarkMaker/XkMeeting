# 前端本地依赖

由 `bun run sync-lib` 从 `node_modules` 同步，勿手改。

若曾出现 `Duplicate key "eslint"`，来自上游 `mediasoup-client` 的 `package.json` 笔误，可忽略，不影响生成的 `mediasoup-client.min.js`。

| 文件 | 来源 | 许可证 |
|------|------|--------|
| `socket.io.min.js` | socket.io/client-dist | MIT |
| `mediasoup-client.min.js` | mediasoup-client (bun build IIFE) | ISC |
