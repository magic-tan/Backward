import React from "react";

interface UploadAreaProps {
  onFileSelect: () => void;
  isProcessing: boolean;
}

export const UploadArea: React.FC<UploadAreaProps> = ({
  onFileSelect,
  isProcessing,
}) => {
  return (
    <button
      type="button"
      onClick={!isProcessing ? onFileSelect : undefined}
      className={`upload-stage ${isProcessing ? "upload-stage-disabled" : ""}`}
    >
      <div className="upload-stage-inner">
        <div className="upload-badge">Media In</div>
        <div className="mt-5 flex flex-col gap-3">
          <h3 className="text-3xl font-semibold text-anthropic-dark md:text-4xl">
            {isProcessing
              ? "素材处理中，请稍候"
              : "选择一张图片，或一段想拆解的视频"}
          </h3>
          <p className="mx-auto max-w-2xl text-sm leading-7 text-anthropic-gray md:text-base">
            支持 JPG、PNG、WEBP、GIF、MP4、MOV、AVI、WEBM。视频会自动截取最多 30
            秒并逐帧分析。
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs uppercase tracking-[0.26em] text-anthropic-gray">
          <span>Click To Browse</span>
          <span className="opacity-35">•</span>
          <span>Vision Model Ready</span>
          <span className="opacity-35">•</span>
          <span>30s Max Clip</span>
        </div>
      </div>
    </button>
  );
};
