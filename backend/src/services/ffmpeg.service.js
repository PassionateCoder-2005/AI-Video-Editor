import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

export const getVideoMetadata = async (videoPath) => {
    const { stdout } = await execFileAsync("ffprobe", [
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        videoPath
    ]);

    return JSON.parse(stdout);
};
export const getVideoInfo = async (videoPath) => {
    const metadata = await getVideoMetadata(videoPath);

    const videoStream = metadata.streams.find(
        (stream) => stream.codec_type === "video"
    );

    const audioStream = metadata.streams.find(
        (stream) => stream.codec_type === "audio"
    );
    const [numerator, denominator] = videoStream.avg_frame_rate
        .split("/")
        .map(Number);

    const fps = denominator ? numerator / denominator : 0;
    return {
        duration: Number(metadata.format.duration),
        width: videoStream.width,
        height: videoStream.height,
        codec: videoStream.codec_name,
        size: Number(metadata.format.size),
        hasAudio: !!audioStream,
        audioCodec: audioStream?.codec_name || null,
        fps: fps,
        aspectRatio: videoStream.display_aspect_ratio || null,
        bitrate: Number(videoStream.bit_rate) || null,
    };
};
export const cutVideo = async (
    inputPath,
    outputPath,
    startTime,
    duration
) => {
    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(duration) ||
        startTime < 0 ||
        duration <= 0
    ) {
        throw new Error("Invalid start time or duration");
    }
    const videoInfo = await getVideoInfo(inputPath);

    if (startTime + duration > videoInfo.duration) {
        const err = new Error("Cut duration exceeds video length");
        err.statusCode = 400;
        throw err;
    }
    await execFileAsync("ffmpeg", [
        "-i", inputPath,
        "-ss", String(startTime),
        "-t", String(duration),
        "-c:v", "libx264",
        "-c:a", "aac",
        "-y",
        outputPath
    ]);

    return outputPath;
};
export const generateThumbnail = async (inputPath, outputPath) => {
    await execFileAsync("ffmpeg", [
        "-i", inputPath,
        "-ss", "1",
        "-frames:v", "1",
        "-y",
        outputPath,
    ]);

    return outputPath;
};

export const detectScenes = async (videoPath, threshold = 0.05) => {
    const { stderr } = await execFileAsync("ffmpeg", [
        "-i", videoPath,
        "-filter:v", `select='gt(scene,${threshold})',showinfo`,
        "-f", "null",
        "NUL",
    ]);
const metadata = await getVideoMetadata(videoPath);
const duration = Number(metadata.format.duration);
    const timestamps = [];
    const regex = /pts_time:([0-9.]+)/g;

    let match;

    while ((match = regex.exec(stderr)) !== null) {
        const timestamp = Number(match[1]);

        // Ignore the first frame of the video.
        if (timestamp > 0.1 && timestamp < duration - 0.5) {
            const lastTimestamp = timestamps[timestamps.length - 1];

            if (
                lastTimestamp === undefined ||
                timestamp - lastTimestamp > 1
            ) {
                timestamps.push(timestamp);
            }
        }
    }
    console.log("Video duration:", duration);
console.log("Raw detected timestamps:", timestamps);

    return timestamps;
};
