
import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const model = "gemini-2.5-flash";

/**
 * Translates the given text into Korean using the Gemini API.
 * @param text The text to translate.
 * @returns A promise that resolves to the translated text.
 */
export async function translateText(text: string): Promise<string> {
  if (!text.trim()) {
    return "";
  }
  
  const prompt = `Please translate the following text into natural, fluent Korean. It is crucial that you preserve the original paragraph structure and formatting. If the original text contains line breaks to separate paragraphs, the translated text must also include corresponding line breaks.\n\nOriginal Text:\n---\n${text}`;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });
    
    if (response && response.text) {
        return response.text.trim();
    } else {
        throw new Error("Received an invalid response from the AI model.");
    }
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to get a translation from the AI service. Please check your API key and network connection.");
  }
}
