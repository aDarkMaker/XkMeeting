import type { types } from "mediasoup";
import { config } from "../config";
import { getWorker } from "./index";

const mediaCodecs: NonNullable<types.RouterOptions["mediaCodecs"]> = [
  {
    kind: "audio",
    mimeType: "audio/opus",
    clockRate: 48000,
    channels: 2,
  },
  {
    kind: "video",
    mimeType: "video/VP8",
    clockRate: 90000,
    parameters: { "x-google-start-bitrate": 1000 },
  },
];

export class MediaRoom {
  public router: types.Router;

  private constructor(router: types.Router) {
    this.router = router;
  }

  static async create(): Promise<MediaRoom> {
    const worker = getWorker();
    const router = await worker.createRouter({ mediaCodecs });
    return new MediaRoom(router);
  }

  async createWebRtcTransport(): Promise<types.WebRtcTransport> {
    const transport = await this.router.createWebRtcTransport({
      listenIps: [{ ip: config.listenIp, announcedIp: config.announceIp }],
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
      initialAvailableOutgoingBitrate: 1000000,
    });

    return transport;
  }

  close(): void {
    this.router.close();
  }
}
