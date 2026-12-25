import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const extractVideoMetadata = async (inputPath) => {
    const { stdout } = await execFileAsync("ffprobe", [
        "-v", "error",
        "-show_streams",
        "-show_format",
        "-of", "json",
        inputPath
    ]);

    const metadata = JSON.parse(stdout);

    const videoStream = metadata.streams.find(
        (stream) => stream.codec_type === "video"
    );

    const audioStream = metadata.streams.find(
        (stream) => stream.codec_type === "audio"
    );

    if (!videoStream) {
        throw new Error("No video stream found");
    }

    const [numerator, denominator] = (
        videoStream.avg_frame_rate || "0/1"
    ).split("/").map(Number);

    return {
        duration: Number(metadata.format.duration),
        width: videoStream.width,
        height: videoStream.height,
        frameRate: denominator ? numerator / denominator : 0,
        videoCodec: videoStream.codec_name,
        audioCodec: audioStream?.codec_name || null,
        hasAudio: Boolean(audioStream),
        size: Number(metadata.format.size),
        contentType: "video/mp4"
    };
};