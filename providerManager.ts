
import { ProviderType, ProviderConfig, VideoConfig, ImageConfig, AudioConfig, ContinuityIntent, ContinuityMode, ModelParameters, LAWResult } from '../types';
import * as gemini from './geminiService';

const validateGovernance = (provider: ProviderConfig, action: string, params?: ModelParameters) => {
  if (provider.type === 'google') {
    if (params?.useSearch || params?.useMaps) {
      return true; 
    }
  }
  if (provider.type === 'openai') {
    if (action === 'extend' || action === 'extract') {
      throw new Error(`GOVERNANCE_LOCK: OpenAI provider does not support ${action.toUpperCase()} kernels.`);
    }
  }
  return true;
};

export const dispatchImage = async (
  provider: ProviderConfig,
  prompt: string,
  config: ImageConfig,
  params: ModelParameters,
  thermal: number = 0
): Promise<{ url: string; groundingMetadata: any; lawResult?: LAWResult }> => {
  validateGovernance(provider, 'image', params);

  if (provider.type === 'google') {
    return gemini.generateImage(prompt, config, params, thermal);
  }

  if (provider.type === 'openai') {
    let size = "1024x1024";
    if (config.aspectRatio === '16:9') size = "1792x1024";
    if (config.aspectRatio === '9:16') size = "1024x1792";

    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${provider.apiKey}`
      },
      body: JSON.stringify({
        model: "dall-e-3",
        prompt,
        n: 1,
        size,
        quality: config.quality === 'high' ? 'hd' : 'standard'
      })
    });
    
    if (!response.ok) {
      const err = await response.json();
      throw new Error(`OPENAI_IMAGE_FAULT: ${err.error?.message || response.statusText}`);
    }
    
    const data = await response.json();
    return { url: data.data[0].url, groundingMetadata: null };
  }

  throw new Error(`DISPATCHER_ERROR: Provider ${provider.type} unsupported for STILL_SYNTH.`);
};

export const dispatchEdit = async (
  provider: ProviderConfig,
  imageUri: string,
  prompt: string,
  params: ModelParameters,
  thermal: number = 0
): Promise<string> => {
  validateGovernance(provider, 'edit');
  if (provider.type === 'google') {
    return gemini.editImage(imageUri, prompt, params, thermal);
  }
  throw new Error(`DISPATCHER_ERROR: Provider ${provider.type} unsupported for EDIT_KERNEL.`);
};

export const dispatchExtend = async (
  provider: ProviderConfig,
  parentVideoObject: any,
  prompt: string,
  onProgress?: (msg: string) => void,
  thermal: number = 0,
  params?: ModelParameters
): Promise<{ url: string; rawVideo?: any }> => {
  validateGovernance(provider, 'extend');
  if (provider.type === 'google') {
    return gemini.extendVideo(parentVideoObject, prompt, onProgress, thermal, params);
  }
  throw new Error(`DISPATCHER_ERROR: Provider ${provider.type} unsupported for TEMPORAL_EXTENSION.`);
};

export const dispatchSpeech = async (
  provider: ProviderConfig,
  text: string,
  config: AudioConfig
): Promise<string> => {
  validateGovernance(provider, 'audio');
  if (provider.type === 'google') {
    return gemini.generateSpeech(text, config);
  }

  if (provider.type === 'openai') {
    const voiceMap: Record<string, string> = {
      'Zephyr': 'alloy', 'Puck': 'echo', 'Charon': 'onyx', 'Kore': 'nova', 'Fenrir': 'shimmer'
    };
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${provider.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: "tts-1-hd", input: text, voice: voiceMap[config.voiceName] || 'alloy' })
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(`OPENAI_VOICE_FAULT: ${err.error?.message || response.statusText}`);
    }
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }
  throw new Error(`DISPATCHER_ERROR: Provider ${provider.type} unsupported for AURAL_SYNTH.`);
};

export const dispatchVideo = async (
  provider: ProviderConfig,
  prompt: string,
  imageUri?: string,
  onProgress?: (msg: string) => void,
  videoConfig?: VideoConfig,
  parentVideoObject?: any,
  thermal: number = 0,
  params?: ModelParameters
): Promise<{ url: string; rawVideo?: any }> => {
  validateGovernance(provider, 'video');
  if (provider.type === 'google') {
    return gemini.generateVideo(prompt, imageUri, undefined, videoConfig, onProgress, parentVideoObject, thermal, params);
  }
  throw new Error(`DISPATCHER_ERROR: Provider ${provider.type} unsupported for NATIVE_MOTION.`);
};
