/** The sound of a scene: the background it names in `sound`, or else the ambience made from what is in it. */
import type { SceneConfig } from '../engine/types.ts';
import { ambience, type Ambience, type AmbienceOptions } from './ambience.ts';
import { background, type Recording } from './background.ts';
import fireFile from './recordings/fire-crackling.flac?url';

async function fireRecording(): Promise<Recording> {
  const answer = await fetch(fireFile);
  if (!answer.ok) throw new Error(`The fire recording is missing: ${answer.status}`);
  // an offline context decodes without a click on the page, and brings the sound to 48 kHz
  const buffer = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await answer.arrayBuffer());
  return [buffer.getChannelData(0), buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1))];
}

export async function soundOf(config: SceneConfig, options: AmbienceOptions): Promise<Ambience> {
  return config.sound ? background(config, config.sound, fireRecording, options) : ambience(config, options);
}
