import os from "node:os";

const LAN_IP = (() => {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal) return iface.address;
    }
  }
  return "localhost";
})();

export const config = {
  listenIp: "0.0.0.0",
  listenPort: 443,
  announceIp: LAN_IP,

  mediasoup: {
    numWorkers: 1,
    worker: {
      rtcMinPort: 40000,
      rtcMaxPort: 49999,
      logLevel: "warn",
      logTags: ["info", "ice", "dtls", "rtp", "sctp"] as const,
    },
  },
};
