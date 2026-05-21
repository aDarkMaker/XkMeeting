# XkMeeting

内网实时多人会议软件，基于 Mediasoup SFU 架构。

## 架构

```
Browser (Host) ──? POST /api/rooms ──? Signaling Server (Express + Socket.IO)
       │                                      │
       │  共享链接 (含 roomId)                  │  创建 Router
       ?                                      ?
    Joinee ───? WebRTC (produce/consume) ──? Mediasoup Worker (SFU)
```

| 层     | 技术                             |
| ------ | -------------------------------- |
| 运行时 | Bun                              |
| 信令   | Express + Socket.IO (TypeScript) |
| 媒体   | Mediasoup 3.x (SFU)              |
| 前端   | Vanilla JS + mediasoup-client    |
| 加密   | OpenSSL 自签证书 (HTTPS/WSS)     |

## 目录

```
XkMeeting/
├── server/src/
│   ├── index.ts           # 入口 (HTTP/HTTPS + Socket.IO)
│   ├── config.ts          # 端口、IP、Mediasoup 参数
│   ├── signaling/
│   │   ├── index.ts       # Socket.IO 信令路由
│   │   └── room.ts        # 房间 CRUD + 密码验证
│   └── media/
│       ├── index.ts       # Mediasoup Worker 管理
│       └── room.ts        # Router + Transport 工厂
├── client/public/
│   ├── index.html         # SPA 前端
│   ├── style.css          # 深色 UI
│   └── app.js             # mediasoup-client 集成
├── scripts/gen-cert.sh    # 自签证书生成
└── package.json           # Bun workspace
```

## 快速启动

```bash
# 1. 安装 Bun
curl -fsSL https://bun.sh/install | bash

# 2. 安装依赖（会构建 mediasoup-worker；若被拦截则执行下一步）
bun install
# 若 install 提示 Blocked postinstall：
#   bun pm trust mediasoup && bun run build-worker

# 3. 同步前端本地库 (socket.io / mediasoup-client)
bun run sync-lib

# 4. 生成证书 (局域网需要 HTTPS)
bun run cert

# 5. 启动服务
bun run dev

# 6. 打开浏览器访问
#    https://<你的局域网IP>
```

首次启动后，点击「发起会议」创建房间，复制邀请链接分享给内网其他人。对方打开链接后输入 4 位密码即可加入。

## 常见问题

`ENOENT mediasoup-worker`：`mediasoup` 原生 Worker 未构建。执行：

```bash
bun pm trust mediasoup
bun run build-worker
```

需可访问 GitHub（下载预编译包）或本机具备 Python3 + C++ 编译环境（本地编译，耗时较长）。

## 许可证

MIT
