import React from "react";

interface PreviewAreaProps {
  fileUrl: string | null;
  fileName: string | null;
  isVideo: boolean;
  onReupload: () => void;
}

export const PreviewArea: React.FC<PreviewAreaProps> = ({
  fileUrl,
  fileName,
  isVideo,
  onReupload,
}) => {
  if (!fileUrl) return null;

  return (
    <section className="card">
      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="section-eyebrow">Preview Desk</p>
          <h3 className="section-title text-2xl">{fileName}</h3>
        </div>
        <button type="button" onClick={onReupload} className="btn-secondary">
          重新选择素材
        </button>
      </div>

      <div className="preview-frame">
        {isVideo ? (
          <video src={fileUrl} controls className="preview-media" />
        ) : (
          <img
            src={fileUrl}
            alt="Preview"
            className="preview-media object-contain"
          />
        )}
      </div>
    </section>
  );
};
