import { v4 as uuid } from "uuid";
import type { types } from "mediasoup";
import { MediaRoom } from "../media/room";

interface Peer {
  id: string;
  name: string;
  producers: Map<string, types.Producer>;
  consumers: Map<string, types.Consumer>;
  transports: Map<string, types.WebRtcTransport>;
}

export interface RoomInfo {
  id: string;
  password: string;
  peers: Peer[];
  createdAt: number;
}

const rooms = new Map<
  string,
  { mediaRoom: MediaRoom; password: string; peers: Map<string, Peer> }
>();

function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 8);
}

function generatePassword(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export async function createRoom(): Promise<{
  roomId: string;
  password: string;
}> {
  const mediaRoom = await MediaRoom.create();
  const roomId = generateRoomId();
  const password = generatePassword();
  rooms.set(roomId, { mediaRoom, password, peers: new Map() });
  return { roomId, password };
}

export function getRoom(roomId: string) {
  return rooms.get(roomId) ?? null;
}

export function validatePassword(roomId: string, password: string): boolean {
  const room = rooms.get(roomId);
  return room ? room.password === password : false;
}

export function addPeer(roomId: string, peerId: string, name: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  room.peers.set(peerId, {
    id: peerId,
    name,
    producers: new Map(),
    consumers: new Map(),
    transports: new Map(),
  });
}

export function removePeer(roomId: string, peerId: string): void {
  const room = rooms.get(roomId);
  if (!room) return;

  const peer = room.peers.get(peerId);
  if (peer) {
    for (const consumer of peer.consumers.values()) consumer.close();
    for (const producer of peer.producers.values()) producer.close();
    for (const transport of peer.transports.values()) transport.close();
    room.peers.delete(peerId);
  }

  if (room.peers.size === 0) {
    room.mediaRoom.close();
    rooms.delete(roomId);
  }
}

export function getMediaRoom(roomId: string): MediaRoom | null {
  return rooms.get(roomId)?.mediaRoom ?? null;
}

export function getPeers(roomId: string): Peer[] {
  const room = rooms.get(roomId);
  return room ? [...room.peers.values()] : [];
}

export function getPeer(roomId: string, peerId: string): Peer | null {
  return rooms.get(roomId)?.peers.get(peerId) ?? null;
}

export function getRoomIds(): string[] {
  return [...rooms.keys()];
}
