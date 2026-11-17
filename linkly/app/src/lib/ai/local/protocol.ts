// Messages between the page and the on-device AI worker (public/ai-worker.js).
export type Dtype = string | Record<string, string>;

export type WorkerRequest =
  | { type: "load"; repo: string; family: "gemma4" | "qwen3"; dtype: Dtype }
  | { type: "generate"; rid: number; system: string; user: string; maxTokens: number; temperature: number }
  | { type: "cached"; rid: number; repo: string; family: "gemma4" | "qwen3"; dtype: Dtype }
  | { type: "remove"; rid: number; repo: string; family: "gemma4" | "qwen3"; dtype: Dtype }
  | { type: "abort"; rid: number };

export type WorkerEvent =
  | { type: "load-progress"; loaded: number; total: number }
  | { type: "load-done" }
  | { type: "load-error"; message: string }
  | { type: "result"; rid: number; text: string }
  | { type: "flag"; rid: number; value: boolean }
  | { type: "error"; rid: number; message: string };
