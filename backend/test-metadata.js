import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";

import { downloadFromS3 } from "./src/utils/s3.utils.js";
import { extractVideoMetadata } from "./src/services/videosMetadata.service.js";

const s3Key = "users/6b28cf0a41981219d8fd5360/projects/6b2cc20a3438616459ecd5fc/videos/c9744e19-a553-4912-95b5-5da03cce2ece.mp4";

const inputPath = path.join(os.tmpdir(), "metadata-test.mp4");

try {
    await downloadFromS3(s3Key, inputPath);

    console.log("Video downloaded successfully!");

    const metadata = await extractVideoMetadata(inputPath);

    console.log("Video Metadata:", metadata);
} catch (error) {
    console.error("Metadata extraction failed:", error.message);
} finally {
    await fs.rm(inputPath, { force: true });
}