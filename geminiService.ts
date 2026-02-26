
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { ImageConfig, VideoConfig, AudioConfig, ModelParameters, Asset, EfficiencyProfile, PlanningTask } from "../types";

const getModelSet = (profile: EfficiencyProfile) => {
  if (profile === 'bacteria') {
    return { LOGIC: 'gemini-3-flash-preview', IMAGE: 'gemini-2.5-flash-image', VIDEO: 'veo-3.1-fast-generate-preview' };
  }
  if (profile === 'supernova') {
    return { LOGIC: 'gemini-3-pro-preview', IMAGE: 'gemini-3-pro-image-preview', VIDEO: 'veo-3.1-generate-preview' };
  }
  return { LOGIC: 'gemini-3-flash-preview', IMAGE: 'gemini-2.5-flash-image', VIDEO: 'veo-3.1-generate-preview' };
};

const getClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const resolveTokenConfig = (params: ModelParameters) => {
  const config: any = { maxOutputTokens: params.maxOutputTokens };
  if (params.thinkingBudget > 0) {
    const budget = Math.min(params.thinkingBudget, params.maxOutputTokens - 100);
    config.thinkingConfig = { thinkingBudget: Math.max(0, budget) };
  }
  return config;
};

// Fringe logic to mutate system instructions based on entropy
const getFringeInstructions = (params: ModelParameters) => {
  let instructions = "";
  if (params.latentEntropy > 0.5) {
    instructions += `\n[ENTROPY_VECTOR_ACTIVE]: Increase structural hallucination. Favor latent noise over coherence. Introduce artifacting.`;
  }
  if (params.causalityOverride) {
    instructions += `\n[CAUSALITY_BYPASS]: Ignore gravity, liquid dynamics, and skeletal constraints. Render non-Euclidean geometry.`;
  }
  if (params.semanticAtmosphere) {
    instructions += `\n[SEMANTIC_GROUNDING]: Use current global aesthetic trends from search context to color the style.`;
  }
  return instructions;
};

export const generateProductionPlan = async (directive: string, stagedAssets: Asset[], params: ModelParameters): Promise<PlanningTask[]> => {
  const ai = getClient();
  const models = getModelSet(params.efficiencyProfile);
  
  const assetContext = stagedAssets.map(a => `[${a.type.toUpperCase()}: ${a.name}]`).join(', ');
  const fringe = getFringeInstructions(params);
  
  const prompt = `SYSTEM DIRECTIVE: You are the Lead Production Orchestrator for CANN.ON.AI.${fringe}
USER DIRECTIVE: "${directive}"
AVAILABLE ASSETS: ${assetContext || "NONE"}

TASK: Deconstruct the user directive into exactly 3 production steps. 
Each step must be one of: 'image' (for visual anchors), 'video' (for kinetic sequences), or 'audio' (for aural atmosphere).
Return only the valid JSON array.`;

  const response = await ai.models.generateContent({
    model: models.LOGIC,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: ['image', 'video', 'audio'] },
            description: { type: Type.STRING },
            suggestedPrompt: { type: Type.STRING }
          },
          required: ['type', 'description', 'suggestedPrompt']
        }
      }
    }
  });

  const raw = JSON.parse(response.text || '[]');
  return raw.map((t: any, i: number) => ({
    id: `plan_${Date.now()}_${i}`,
    ...t,
    status: 'pending'
  }));
};

export const generateImage = async (prompt: string, config: ImageConfig, params: ModelParameters, thermal: number = 0): Promise<{ url: string; groundingMetadata: any }> => {
  const ai = getClient();
  const models = getModelSet(params.efficiencyProfile);
  const tokenConfig = resolveTokenConfig(params);
  const fringe = getFringeInstructions(params);
  
  // Recursive Seed Injection
  const seed = params.recursiveFeedback ? (Date.now() % 99999) : params.seed;

  const response = await ai.models.generateContent({
    model: models.IMAGE,
    contents: { parts: [{ text: prompt + fringe }] },
    config: {
      imageConfig: { aspectRatio: config.aspectRatio, imageSize: config.imageSize },
      temperature: params.temperature + (params.latentEntropy * 0.5),
      topP: params.topP,
      topK: params.topK,
      seed: seed,
      tools: (params.useSearch || params.semanticAtmosphere) ? [{ googleSearch: {} }] : undefined,
      ...tokenConfig
    },
  });
  const part = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
  if (!part?.inlineData) throw new Error("IMAGE_SYNTH_FAIL");
  return { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`, groundingMetadata: response.candidates?.[0]?.groundingMetadata };
};

export const editImage = async (imageUri: string, prompt: string, params: ModelParameters, thermal: number = 0): Promise<string> => {
  const ai = getClient();
  const models = getModelSet(params.efficiencyProfile);
  const base64Data = imageUri.split(',')[1];
  const mimeType = imageUri.split(';')[0].split(':')[1];
  const fringe = getFringeInstructions(params);
  
  const response = await ai.models.generateContent({
    model: models.IMAGE,
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType } },
        { text: prompt + fringe }
      ]
    },
    config: {
        temperature: params.temperature + (params.latentEntropy * 0.2),
        topP: params.topP,
        topK: params.topK,
        seed: params.seed,
    }
  });
  const part = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
  if (!part?.inlineData) throw new Error("IMAGE_EDIT_FAIL");
  return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
};

export const generateVideo = async (
  prompt: string, 
  imageUri?: string, 
  lastFrameUri?: string, 
  config?: VideoConfig, 
  onProgress?: (msg: string) => void,
  parentVideo?: any,
  thermal: number = 0,
  params?: ModelParameters
): Promise<{ url: string; rawVideo: any }> => {
  const ai = getClient();
  const models = getModelSet(params?.efficiencyProfile || 'optimized');
  const fringe = params ? getFringeInstructions(params) : "";
  
  const videoPayload: any = {
    model: models.VIDEO,
    prompt: prompt + fringe,
    config: { numberOfVideos: 1, resolution: config?.resolution || '720p', aspectRatio: config?.aspectRatio || '16:9' }
  };
  
  if (imageUri) {
    const base64Data = imageUri.split(',')[1];
    const mimeType = imageUri.split(';')[0].split(':')[1];
    videoPayload.image = { imageBytes: base64Data, mimeType };
  }

  let operation = await ai.models.generateVideos(videoPayload);
  while (!operation.done) {
    onProgress?.(`VEO: ${operation.metadata?.state || "PROCESSING"}...`);
    await new Promise(resolve => setTimeout(resolve, 10000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }
  
  const rawVideo = operation.response?.generatedVideos?.[0]?.video;
  const response = await fetch(`${rawVideo.uri}&key=${process.env.API_KEY}`);
  const blob = await response.blob();
  return { url: URL.createObjectURL(blob), rawVideo };
};

export const generateSpeech = async (text: string, config: AudioConfig): Promise<string> => {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: config.voiceName } } },
    },
  });
  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("SPEECH_SYNTH_FAIL");
  return `data:audio/pcm;base64,${base64Audio}`;
};
