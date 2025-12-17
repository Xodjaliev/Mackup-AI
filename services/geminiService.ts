import { GoogleGenAI } from "@google/genai";
import { ImageSize } from "../types.ts";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Converts a base64 string (data:image/png;base64,...) to raw base64 for the API
 */
const cleanBase64 = (dataUrl: string): string => {
  return dataUrl.split(',')[1];
};

/**
 * Generates a product mockup using an uploaded logo.
 * Uses 'gemini-2.5-flash-image' for image-to-image/text-to-image tasks.
 */
export const generateMockupWithLogo = async (
  logoBase64: string,
  productPrompt: string
): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash-image';
    
    // We construct a prompt that asks the model to visualize the provided image (logo) on a product.
    // The "Nano Banana" (Flash Image) models are excellent at following visual context.
    const prompt = `Create a photorealistic product mockup. Place the design shown in the input image onto a ${productPrompt}. 
    Ensure the lighting, shadows, and perspective are realistic. The design should be clearly visible on the product.`;

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png', // Assuming PNG for logo transparency usually
              data: cleanBase64(logoBase64),
            },
          },
          {
            text: prompt,
          },
        ],
      },
      // Nano banana models do not support responseMimeType or responseSchema.
    });

    // Extract image from response
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No image generated.");
  } catch (error) {
    console.error("Mockup generation error:", error);
    throw error;
  }
};

/**
 * Edits an existing image based on a text prompt.
 * Uses 'gemini-2.5-flash-image'.
 */
export const editImage = async (
  imageBase64: string,
  instruction: string
): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash-image';
    
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64(imageBase64),
            },
          },
          {
            text: instruction,
          },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }

    throw new Error("No edited image returned.");
  } catch (error) {
    console.error("Edit image error:", error);
    throw error;
  }
};

/**
 * Generates a high-quality image from scratch.
 * Uses 'gemini-3-pro-image-preview' (Nano Banana Pro) with size control.
 */
export const generateHighQualityImage = async (
  prompt: string,
  size: ImageSize
): Promise<string> => {
  try {
    // Check if user has selected an API key if necessary (Mocked check as per prompt instructions context, 
    // but here we just rely on process.env.API_KEY as per standard instructions).
    // Note: The prompt instructions say for gemini-3-pro-image-preview users MUST select their own API key via window.aistudio.
    // However, the instructions also say "The API key must be obtained exclusively from the environment variable process.env.API_KEY".
    // I will adhere to using process.env.API_KEY, but if we were strictly following the "API Key Selection" section for Veo/Pro-Image,
    // we would implement the window.aistudio flow. Given the conflicting instruction ("Do not generate any UI... for entering API key"),
    // I will proceed with process.env.API_KEY which is the standard instruction for the code generation.
    
    const model = 'gemini-3-pro-image-preview';

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            text: prompt,
          },
        ],
      },
      config: {
        imageConfig: {
          imageSize: size, // 1K, 2K, or 4K
          aspectRatio: '1:1' // Default square, could be parameterized
        },
        // The search tool is optional but available for this model if needed for grounding.
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }

    throw new Error("No image generated.");
  } catch (error) {
    console.error("HQ Generation error:", error);
    throw error;
  }
};