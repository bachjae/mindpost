// The free, open AI models Stickwell can run inside the browser (or the Android app). No account, no key,
// no server: the files come straight from Hugging Face once and stay in the browser's own storage.

export interface LocalModel {
  key: string;
  /** Hugging Face repo (ONNX build for transformers.js). */
  repo: string;
  family: "gemma4" | "qwen3";
  name: string;
  blurb: string;
  /** Download size in GB. */
  sizeGB: number;
  /** Download size when the GPU can't do 16-bit maths (bigger files). */
  sizeNoF16GB?: number;
  /** Quantisation (per part for Gemma). `f16` variants need the "shader-f16" GPU feature. */
  dtype: string | Record<string, string>;
  /** Used when the GPU can't do 16-bit maths. Null = this model can't run there. */
  dtypeNoF16: string | Record<string, string> | null;
}

const GEMMA_PARTS = (d: string, vision = d) => ({ embed_tokens: d, decoder_model_merged: d, audio_encoder: d, vision_encoder: vision });

export const LOCAL_MODELS: LocalModel[] = [
  {
    key: "gemma4-e2b",
    repo: "onnx-community/gemma-4-E2B-it-ONNX",
    family: "gemma4",
    name: "Gemma 4 · Standard",
    blurb: "Best answers. For laptops and desktops.",
    sizeGB: 3.4,
    sizeNoF16GB: 3.9,
    dtype: GEMMA_PARTS("q4f16"),
    dtypeNoF16: GEMMA_PARTS("q4"),
  },
  {
    key: "gemma4-e2b-lite",
    repo: "onnx-community/gemma-4-E2B-it-qat-mobile-ONNX",
    family: "gemma4",
    name: "Gemma 4 · Lite",
    blurb: "Smaller Gemma for newer phones and tablets.",
    sizeGB: 2.6,
    dtype: GEMMA_PARTS("q2f16", "fp16"),
    dtypeNoF16: null,
  },
  {
    key: "qwen3-1.7b",
    repo: "onnx-community/Qwen3-1.7B-ONNX",
    family: "qwen3",
    name: "Qwen 3 · Small",
    blurb: "Small download and quick answers. Good for phones and slow internet.",
    sizeGB: 1.4,
    dtype: "q4f16",
    // Its only other 4-bit build is one 2.15 GB file: browsers can't hold a single file that big
    // (and ONNX can't read one), and the 8-bit build runs out of memory. Qwen 3 Tiny covers these devices.
    dtypeNoF16: null,
  },
  {
    key: "qwen3-0.6b",
    repo: "onnx-community/Qwen3-0.6B-ONNX",
    family: "qwen3",
    name: "Qwen 3 · Tiny",
    blurb: "The smallest model, for devices the others can't run on. Answers are simpler and more often wrong: check key facts.",
    sizeGB: 0.6,
    sizeNoF16GB: 0.9,
    dtype: "q4f16",
    dtypeNoF16: "q4",
  },
];

export function localModel(key: string | null | undefined): LocalModel | undefined {
  return LOCAL_MODELS.find((m) => m.key === key);
}
