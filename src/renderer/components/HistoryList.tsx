import React from "react";
import { HistoryItem } from "../../shared/types";

interface HistoryListProps {
  history: HistoryItem[];
  onSelectItem: (item: HistoryItem) => void;
  onClearHistory: () => void;
  selectedId?: string | null;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  history,
  onSelectItem,
  onClearHistory,
  selectedId = null,
}) => {
  return (
    <section className="card">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="section-eyebrow">Archive</p>
          <h3 className="section-title text-2xl">历史记录</h3>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="btn-secondary"
          >
            清空记录
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="placeholder-panel">
          还没有历史记录。完成一次反推后，这里会自动保存你的文件名、时间和结果。
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className={`history-item ${selectedId === item.id ? "history-item-active" : ""}`}
            >
              <div className="min-w-0 flex-1 text-left">
                <div className="truncate text-base font-semibold text-anthropic-dark">
                  {item.fileName}
                </div>
                <div className="mt-1 text-xs uppercase tracking-[0.22em] text-anthropic-gray">
                  {new Date(item.timestamp).toLocaleString()}
                </div>
              </div>
              <span
                className={`history-badge ${item.type === "image" ? "history-badge-image" : "history-badge-video"}`}
              >
                {item.type === "image" ? "图片" : "视频"}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
