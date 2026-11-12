// Messages between the page and the AI worker.
export interface LoadRequest {
  type: "load";
  repo: string;
  dtype: Record<string, string>;
  /** Where each part runs: "webgpu" or "wasm" (CPU). */
  device: Record<string, string>;
}
export interface GenerateRequest {
  type: "generate";
  rid: number;
  system: string;
  user: string;
  /** A photo to read (JPEG/PNG bytes). */
  image?: Blob;
  maxTokens: number;
  temperature: number;
}
export interface SpeechRequest {
  type: "speech";
  rid: number;
  /** 16 kHz mono samples. */
  audio: Float32Array;
  repo: string;
  language?: string;
}
export type WorkerRequest =
  | LoadRequest
  | GenerateRequest
  | SpeechRequest
  | { type: "cached"; rid: number; repo: string; dtype: Record<string, string>; device: Record<string, string> }
  | { type: "remove"; rid: number; repo: string; dtype: Record<string, string>; device: Record<string, string> }
  | { type: "abort"; rid: number }
  | { type: "unload" };

export type WorkerEvent =
  | { type: "load-progress"; loaded: number; total: number }
  | { type: "load-done" }
  | { type: "load-error"; message: string }
  | { type: "tokens"; rid: number; count: number }
  | { type: "speech-progress"; rid: number; done: number; total: number; text: string; downloading?: number }
  | { type: "result"; rid: number; text: string }
  | { type: "flag"; rid: number; value: boolean }
  | { type: "error"; rid: number; message: string };
