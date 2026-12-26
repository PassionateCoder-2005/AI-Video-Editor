import { ChatGoogle } from "@langchain/google";
import config from "../config/config.js";
import fs from "node:fs/promises";
import { HumanMessage } from "@langchain/core/messages";
const model = new ChatGoogle({
    apiKey: config.GEMINI_API_KEY,
    model: "gemini-3.5-flash-lite",
    temperature: 0,
    maxResults: 2,
});

export const detectHighlights = async (frames, videoDuration) => {
    if (!frames.length) {
        throw new Error("No video frames provided");
    }

    const content = [
        {
            type: "text",
            text: `
You are an expert short-form video editor.

Analyze these timestamped video frames and identify visually
interesting moments suitable for YouTube Shorts and Instagram Reels.

Video duration: ${videoDuration} seconds.

Return ONLY valid JSON in this exact format:
{
  "highlights": [
    {
      "startTime": 0,
      "endTime": 5,
      "score": 0.95,
      "reason": "Interesting visual moment"
    }
  ]
}

Rules:
- Identify specific interesting moments, not the entire video.
- Each highlight should normally be 2 to 5 seconds long.
- Return multiple separate highlights when appropriate.
- Do not mark the entire video as a highlight unless every
  sampled moment is genuinely engaging.
- Use the supplied frame timestamps to estimate boundaries.
- Never invent events that are not visible.
- Avoid overlapping highlights.
- Score must be between 0 and 1.
- Return an empty highlights array if nothing is interesting.
`
        }
    ];

    for (const frame of frames) {
        const imageBase64 = await fs.readFile(frame.path, "base64");

        content.push({
            type: "text",
            text: `Frame timestamp: ${frame.timestamp} seconds`
        });

        content.push({
            type: "image_url",
            image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`
            }
        });
    }

    const response = await model.invoke([
        new HumanMessage({ content })
    ]);

    const responseText = typeof response.content === "string"
        ? response.content
        : response.content
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("");

    const cleanedResponse = responseText
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

    const result = JSON.parse(cleanedResponse);
    const validHighlights = result.highlights
    .filter((item) => {
        return (
            Number.isFinite(item.startTime) &&
            Number.isFinite(item.endTime) &&
            Number.isFinite(item.score) &&
            item.startTime >= 0 &&
            item.endTime <= videoDuration &&
            item.startTime < item.endTime &&
            item.score >= 0 &&
            item.score <= 1
        );
    })
    .sort((a, b) => a.startTime - b.startTime);

return validHighlights;

};
export default model;
