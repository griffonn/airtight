/// <reference lib="webworker" />
import { createBotChooser, type BotRequest } from './bots.ts';

const choose = createBotChooser();
self.onmessage = ({ data }: MessageEvent<BotRequest & { id: number }>) => {
  try {
    self.postMessage({ id: data.id, action: choose(data) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
};
