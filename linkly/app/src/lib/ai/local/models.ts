// The AI models Linkly can download and run inside the browser. No account, no key, no server:
// the files come straight from Hugging Face and are kept in the browser's own storage.

export interface LocalModel {
  key: string;
  /** Hugging Face repo. */
  repo: string;
  name: string;
  blurb: string;
  /** Download size in GB. */
  sizeGB: number;
  /** Download size when the GPU can't do 16-bit maths (bigger files). */
  sizeNoF16GB?: number;
  /** Rough memory the device needs for it to run smoothly. */
  needsRamGB: number;
  /** Quantisation per part of the model. `f16` variants need the "shader-f16" GPU feature. */
  dtype: Record<string, string>;
  /** Used when the GPU can't do 16-bit maths. Null = this model can't run there. */
  dtypeNoF16: Record<string, string> | null;
}

const PARTS = (d: string, vision = d) => ({ embed_tokens: d, decoder_model_merged: d, audio_encoder: d, vision_encoder: vision });

export const LOCAL_MODELS: LocalModel[] = [
  {
    key: "gemma4-e2b",
    repo: "onnx-community/gemma-4-E2B-it-ONNX",
    name: "Gemma 4 · Standard",
    blurb: "Best answers. For laptops and desktops.",
    sizeGB: 3.4,
    sizeNoF16GB: 3.9,
    needsRamGB: 8,
    dtype: PARTS("q4f16"),
    dtypeNoF16: PARTS("q4"),
  },
  {
    key: "gemma4-e2b-lite",
    repo: "onnx-community/gemma-4-E2B-it-qat-mobile-ONNX",
    name: "Gemma 4 · Lite",
    blurb: "Smaller download. For newer phones and tablets, or slow internet.",
    sizeGB: 2.6,
    needsRamGB: 6,
    dtype: PARTS("q2f16", "fp16"),
    dtypeNoF16: null,
  },
];

export function localModel(key: string | null | undefined): LocalModel | undefined {
  return LOCAL_MODELS.find((m) => m.key === key);
}

/** Speech-to-text for recorded and uploaded audio. Small enough to run on any device, even without a GPU. */
export const WHISPER = { repo: "onnx-community/whisper-base", sizeMB: 110 };
