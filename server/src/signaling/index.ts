import type { Server as HttpServer } from "node:http";
import type { Server as HttpsServer } from "node:https";
import { Server as SocketServer } from "socket.io";
import {
  getRoom,
  getMediaRoom,
  addPeer,
  removePeer,
  getPeer,
  getPeers,
} from "./room";

export function createSignalingServer(
  httpServer: HttpServer | HttpsServer,
): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
  });

  io.on("connection", (socket) => {
    let currentRoom = "";
    let currentPeerId = "";

    socket.on("join", async ({ roomId, password, name }, callback) => {
      const room = getRoom(roomId);
      if (!room) return callback({ error: "房间不存在" });
      if (room.password !== password) return callback({ error: "密码错误" });

      currentRoom = roomId;
      currentPeerId = socket.id;
      addPeer(roomId, socket.id, name);
      socket.join(roomId);

      const peers = getPeers(roomId).filter((p) => p.id !== socket.id);
      callback({
        peerId: socket.id,
        routerRtpCapabilities: room.mediaRoom.router.rtpCapabilities,
        peers: peers.map((p) => ({ id: p.id, name: p.name })),
      });

      socket.to(roomId).emit("peer-joined", { peerId: socket.id, name });
    });

    socket.on("create-transport", async (_, callback) => {
      const room = getMediaRoom(currentRoom);
      if (!room) return callback({ error: "房间不存在" });

      try {
        const transport = await room.createWebRtcTransport();
        const peer = getPeer(currentRoom, currentPeerId);
        if (peer) peer.transports.set(transport.id, transport);

        transport.on("dtlsstatechange", (dtlsState) => {
          if (dtlsState === "closed") transport.close();
        });

        callback({
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        });
      } catch (err) {
        callback({ error: (err as Error).message });
      }
    });

    socket.on(
      "connect-transport",
      async (
        {
          transportId,
          dtlsParameters,
        }: { transportId: string; dtlsParameters: unknown },
        callback,
      ) => {
        const peer = getPeer(currentRoom, currentPeerId);
        const transport = peer?.transports.get(transportId);
        if (!transport) return callback({ error: "transport 不存在" });

        try {
          await transport.connect({ dtlsParameters: dtlsParameters as any });
          callback({});
        } catch (err) {
          callback({ error: (err as Error).message });
        }
      },
    );

    socket.on(
      "produce",
      async (
        {
          transportId,
          kind,
          rtpParameters,
        }: { transportId: string; kind: string; rtpParameters: unknown },
        callback,
      ) => {
        const peer = getPeer(currentRoom, currentPeerId);
        const transport = peer?.transports.get(transportId);
        if (!transport) return callback({ error: "transport 不存在" });

        try {
          const producer = await transport.produce({
            kind: kind as any,
            rtpParameters: rtpParameters as any,
          });
          peer!.producers.set(producer.id, producer);

          producer.on("transportclose", () => producer.close());

          callback({ id: producer.id });

          for (const otherPeer of getPeers(currentRoom)) {
            if (otherPeer.id === currentPeerId) continue;
            socket
              .to(otherPeer.id)
              .emit("new-producer", {
                producerId: producer.id,
                peerId: currentPeerId,
                kind,
              });
          }
        } catch (err) {
          callback({ error: (err as Error).message });
        }
      },
    );

    socket.on(
      "consume",
      async (
        {
          transportId,
          producerId,
          rtpCapabilities,
        }: {
          transportId: string;
          producerId: string;
          rtpCapabilities: unknown;
        },
        callback,
      ) => {
        const room = getMediaRoom(currentRoom);
        const peer = getPeer(currentRoom, currentPeerId);
        const transport = peer?.transports.get(transportId);
        if (!room || !transport) return callback({ error: "transport 不存在" });

        try {
          if (
            !room.router.canConsume({
              producerId,
              rtpCapabilities: rtpCapabilities as any,
            })
          ) {
            return callback({ error: "不能消费该 producer" });
          }

          const consumer = await transport.consume({
            producerId,
            rtpCapabilities: rtpCapabilities as any,
            paused: false,
          });

          peer!.consumers.set(consumer.id, consumer);

          consumer.on("transportclose", () => consumer.close());
          consumer.on("producerclose", () => consumer.close());

          callback({
            id: consumer.id,
            producerId,
            kind: consumer.kind,
            rtpParameters: consumer.rtpParameters,
          });
        } catch (err) {
          callback({ error: (err as Error).message });
        }
      },
    );

    socket.on(
      "resume-consumer",
      async ({ consumerId }: { consumerId: string }, callback) => {
        const peer = getPeer(currentRoom, currentPeerId);
        const consumer = peer?.consumers.get(consumerId);
        if (!consumer) return callback({ error: "consumer 不存在" });

        await consumer.resume();
        callback({});
      },
    );

    socket.on("disconnect", () => {
      if (currentRoom && currentPeerId) {
        removePeer(currentRoom, currentPeerId);
        socket.to(currentRoom).emit("peer-left", { peerId: currentPeerId });
      }
    });
  });

  return io;
}
