declare module "fluent-ffmpeg" {
  interface FfprobeData {
    format: {
      duration?: number;
    };
  }

  interface FfmpegProgress {
    percent?: number;
  }

  interface FfmpegCommand {
    setStartTime(time: number): FfmpegCommand;
    duration(seconds: number): FfmpegCommand;
    fps(value: number): FfmpegCommand;
    output(path: string): FfmpegCommand;
    on(
      event: "progress",
      listener: (progress: FfmpegProgress) => void,
    ): FfmpegCommand;
    on(event: "end", listener: () => void): FfmpegCommand;
    on(event: "error", listener: (error: Error) => void): FfmpegCommand;
    run(): void;
  }

  interface FfmpegStatic {
    (input?: string): FfmpegCommand;
    setFfmpegPath(path: string): void;
    ffprobe(
      filePath: string,
      callback: (error: Error | null, metadata: FfprobeData) => void,
    ): void;
  }

  const ffmpeg: FfmpegStatic;
  export default ffmpeg;
}
