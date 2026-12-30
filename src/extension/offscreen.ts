import { playChime } from '../shared/sound';
import type { ExtensionMessage } from '../shared/types';

chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (message.type === 'G1AX_OFFSCREEN_PLAY') {
    playChime(message.soundVolume, message.variant, message.soundPack);
  }
  return false;
});
