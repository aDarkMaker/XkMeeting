import * as mediasoup from "mediasoup";
import type { types } from "mediasoup";
import { config } from "../config";

let nextWorkerIndex = 0;

export const workers: types.Worker[] = [];

export async function createWorkers(): Promise<types.Worker[]> {
  for (let i = 0; i < config.mediasoup.numWorkers; i++) {
    const worker = await mediasoup.createWorker({
      rtcMinPort: config.mediasoup.worker.rtcMinPort,
      rtcMaxPort: config.mediasoup.worker.rtcMaxPort,
      logLevel: config.mediasoup.worker.logLevel,
      logTags: [...config.mediasoup.worker.logTags],
    });

    worker.on("died", () => {
      console.error(`mediasoup worker ${worker.pid} died`);
      process.exit(1);
    });

    workers.push(worker);
  }

  return workers;
}

export function getWorker(): types.Worker {
  const worker = workers[nextWorkerIndex];
  nextWorkerIndex = (nextWorkerIndex + 1) % workers.length;
  return worker;
}
