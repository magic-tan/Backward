import ffmpeg from "fluent-ffmpeg";
import ffmpegStatic from "ffmpeg-static";
import fs from "fs-extra";
import path from "path";
import { BrowserWindow } from "electron";

// 确保ffmpeg路径正确
const ffmpegPath = ffmpegStatic as string;
if (!ffmpegPath) {
  console.error("FFmpeg未找到");
}
ffmpeg.setFfmpegPath(ffmpegPath);

export async function getVideoDuration(filePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) reject(err);
      else resolve(metadata.format.duration || 0);
    });
  });
}

export async function extractFrames(
  filePath: string,
  startTime: number,
  duration: number,
  outputDir: string,
  mainWindow: BrowserWindow,
): Promise<string[]> {
  await fs.ensureDir(outputDir);

  return new Promise((resolve, reject) => {
    ffmpeg(filePath)
      .setStartTime(startTime)
      .duration(duration)
      .fps(1)
      .output(path.join(outputDir, "frame-%04d.png"))
      .on("progress", (progress) => {
        if (mainWindow) {
          // 计算实际进度
          const currentProgress = Math.min((progress.percent || 0) / 2, 50);
          mainWindow.webContents.send(
            "processing-progress",
            currentProgress,
            "正在提取视频帧...",
          );
        }
      })
      .on("end", async () => {
        try {
          const files = await fs.readdir(outputDir);
          const frameFiles = files
            .filter((f) => f.startsWith("frame-") && f.endsWith(".png"))
            .sort()
            .map((f) => path.join(outputDir, f));

          if (frameFiles.length === 0) {
            throw new Error("未提取到视频帧");
          }

          resolve(frameFiles);
        } catch (error) {
          reject(error);
        }
      })
      .on("error", (error) => {
        console.error("FFmpeg错误:", error);
        reject(new Error(`视频处理失败: ${error.message}`));
      })
      .run();
  });
}

export async function cleanupTempDir(dirPath: string) {
  try {
    await fs.remove(dirPath);
  } catch (error) {
    console.error("清理临时目录失败:", error);
  }
}
