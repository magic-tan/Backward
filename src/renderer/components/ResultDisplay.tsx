import React, { useState } from "react";

interface ResultDisplayProps {
  prompt: string | null;
  onCopy: () => void;
  onRetry: () => void;
  onExport: (format: string) => void;
  isProcessing: boolean;
  canRetry?: boolean;
  eyebrow?: string;
  title?: string;
  metaText?: string | null;
  emptyStateText?: string;
}

export const ResultDisplay: React.FC<ResultDisplayProps> = ({
  prompt,
  onCopy,
  onRetry,
  onExport,
  isProcessing,
  canRetry = true,
  eyebrow = "Result Console",
  title = "反推结果",
  metaText = null,
  emptyStateText = "结果会显示在这里。你可以从历史记录重新打开，也可以在生成完成后复制或导出成 TXT、JSON、CSV。",
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false);

  return (
    <section className="card">
      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="section-eyebrow">{eyebrow}</p>
          <h3 className="section-title text-2xl">{title}</h3>
          {metaText && (
            <p className="mt-2 text-sm leading-7 text-anthropic-gray">
              {metaText}
            </p>
          )}
        </div>

        {prompt && (
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={onCopy} className="btn-secondary">
              复制文本
            </button>
            {canRetry && (
              <button type="button" onClick={onRetry} className="btn-primary">
                重新反推
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu((value) => !value)}
                className="btn-tertiary"
              >
                导出结果
              </button>
              {showExportMenu && (
                <div className="export-menu">
                  {["txt", "json", "csv"].map((format) => (
                    <button
                      key={format}
                      type="button"
                      onClick={() => {
                        onExport(format);
                        setShowExportMenu(false);
                      }}
                      className="export-menu-item"
                    >
                      {format.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {isProcessing ? (
        <div className="placeholder-panel py-16 text-center">
          <div className="mx-auto mb-5 h-14 w-14 animate-spin rounded-full border-4 border-anthropic-orange/40 border-t-anthropic-orange" />
          <p className="text-base font-medium text-anthropic-dark">
            模型正在解析内容，请稍候…
          </p>
        </div>
      ) : prompt ? (
        <div className="result-editor">
          <pre className="whitespace-pre-wrap text-sm leading-8 text-anthropic-dark md:text-[15px]">
            {prompt}
          </pre>
        </div>
      ) : (
        <div className="placeholder-panel">{emptyStateText}</div>
      )}
    </section>
  );
};
