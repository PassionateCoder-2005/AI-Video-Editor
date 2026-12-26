
import { GoogleGenAI } from "@google/genai";
import fs from "node:fs/promises";
import path from "node:path";
import config from "../config/config.js";

const ai = new GoogleGenAI({
    apiKey: config.GEMINI_API_KEY,
    httpOptions: {
        apiVersion: "v1beta",
    },
});

const MIME_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
};

const parseTimestamp = (value) => {
    const time = Number.parseFloat(value);

    return Number.isFinite(time) && time >= 0 ? time : null;
};

const createSegments = (words, maxWords = 6) => {
    const segments = [];
    let currentWords = [];

    const saveSegment = () => {
        if (!currentWords.length) return;

        segments.push({
            startTime: currentWords[0].startTime,
            endTime: currentWords[currentWords.length - 1].endTime,
            text: currentWords.map((word) => word.text).join(" "),
        });

        currentWords = [];
    };

    for (const word of words) {
        currentWords.push(word);

        const endsWithPunctuation = /[.!?]$/.test(word.text);

        if (endsWithPunctuation || currentWords.length >= maxWords) {
            saveSegment();
        }
    }

    saveSegment();

    return segments;
};

export const generateCaptions = async (audioPath) => {
    if (!audioPath) {
        throw new Error("Audio path is required");
    }

    const audio = await fs.readFile(audioPath);

    const mimeType =
        MIME_TYPES[path.extname(audioPath).toLowerCase()] ||
        "application/octet-stream";

    const response = await ai.models.generateContent({
        model: "gemini-transcribe-1",
        contents: [
            {
                inlineData: {
                    mimeType,
                    data: audio.toString("base64"),
                },
            },
        ],
        config: {
            audioTranscriptionConfig: {
                wordTimestamp: true,
                mode: "VERBATIM",
            },
        },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];

    const transcript = parts
        .map((part) => part.audioTranscription?.text)
        .filter(Boolean)
        .join(" ")
        .trim();

    if (!transcript) {
        throw new Error("Gemini returned an empty transcript");
    }

    const words = parts.flatMap((part) => {
        const transcription = part.audioTranscription;

        return (transcription?.words ?? [])
            .map((word) => ({
                startTime: parseTimestamp(word.startOffset),
                endTime: parseTimestamp(word.endOffset),
                text: typeof word.word === "string" ? word.word.trim() : "",
            }))
            .filter(
                (word) =>
                    word.startTime !== null &&
                    word.endTime !== null &&
                    word.endTime > word.startTime &&
                    word.text
            );
    });

    const segments = createSegments(words);

    return {
        transcript,
        segments,
        words,
    };
};

export const generateTranscript = async (audioPath) => {
    const { transcript } = await generateCaptions(audioPath);

    return transcript;
};
