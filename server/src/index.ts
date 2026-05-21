import https from "node:https";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import express from "express";
import { config } from "./config";
import { createWorkers } from "./media";
import { createSignalingServer } from "./signaling";
import { createRoom, getRoom, validatePassword } from "./signaling/room";

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "../../client/public")));

app.post("/api/rooms", async (_req, res) => {
  const { roomId, password } = await createRoom();
  res.json({ roomId, password });
});

app.post("/api/rooms/:id/join", (req, res) => {
  const { id } = req.params;
  const { password } = req.body;
  const room = getRoom(id);
  if (!room) return res.status(404).json({ error: "房间不存在" });
  if (!validatePassword(id, password))
    return res.status(403).json({ error: "密码错误" });
  res.json({ roomId: id });
});

function readCerts(): { key: Buffer; cert: Buffer } | null {
  const certDir = path.join(__dirname, "../cert");
  try {
    return {
      key: fs.readFileSync(path.join(certDir, "key.pem")),
      cert: fs.readFileSync(path.join(certDir, "cert.pem")),
    };
  } catch {
    return null;
  }
}

async function main() {
  await createWorkers();

  const certs = readCerts();
  let server: http.Server | https.Server;

  if (certs) {
    server = https.createServer(certs, app);
    console.log(`Starting HTTPS on port ${config.listenPort}`);
  } else {
    server = http.createServer(app);
    console.log(`Starting HTTP on port ${config.listenPort}`);
    console.log(
      'Run "bun run cert" to generate self-signed certificates for HTTPS',
    );
  }

  createSignalingServer(server);

  server.listen(config.listenPort, () => {
    console.log(
      `Server listening on ${config.announceIp}:${config.listenPort}`,
    );
  });
}

main().catch(console.error);
