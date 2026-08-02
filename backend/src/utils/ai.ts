import axios from "axios";

// Helper to query Gemini API directly via HTTP
export const queryGemini = async (prompt: string, fallbackMock: string): Promise<string> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "AIzaSyYourKeyHere" || apiKey.trim() === "") {
    console.log("GEMINI_API_KEY is not configured. Falling back to mock data.");
    return new Promise((resolve) => setTimeout(() => resolve(fallbackMock), 1000));
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const response = await axios.post(
      url,
      {
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1000,
        },
      },
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      return text;
    }
    
    throw new Error("Empty candidate list in Gemini response");
  } catch (error: any) {
    console.error("Gemini API call failed:", error.response?.data || error.message);
    return fallbackMock;
  }
};
