import React, { useEffect, useState } from "react";

interface VideoTrimmerProps {
  duration: number;
  onTrimChange: (startTime: number, duration: number) => void;
}

export const VideoTrimmer: React.FC<VideoTrimmerProps> = ({
  duration,
  onTrimChange,
}) => {
  const maxDuration = Math.min(30, duration);
  const [startTime, setStartTime] = useState(0);
  const [selectedDuration, setSelectedDuration] = useState(maxDuration);
  const maxStartTime = Math.max(0, duration - maxDuration);
  const progressPercent =
    maxStartTime === 0 ? 0 : (startTime / maxStartTime) * 100;

  useEffect(() => {
    setSelectedDuration(maxDuration);
  }, [maxDuration]);

  useEffect(() => {
    onTrimChange(startTime, selectedDuration);
  }, [onTrimChange, selectedDuration, startTime]);

  const handleStartTimeChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const nextStartTime = Number.parseFloat(event.target.value);
    const nextEndTime = Math.min(nextStartTime + maxDuration, duration);
    setStartTime(nextStartTime);
    setSelectedDuration(nextEndTime - nextStartTime);
  };

  return (
    <section className="card">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="section-eyebrow">Clip Control</p>
          <h3 className="section-title text-2xl">选择要分析的视频片段</h3>
        </div>
        <div className="status-pill">最长 {maxDuration.toFixed(0)} 秒</div>
      </div>

      <div className="surface-panel">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="field-label">开始时间</p>
            <p className="text-2xl font-semibold text-anthropic-dark">
              {startTime.toFixed(1)}s
            </p>
          </div>
          <div className="text-right">
            <p className="field-label">选中范围</p>
            <p className="text-sm leading-7 text-anthropic-gray">
              {startTime.toFixed(1)}s -{" "}
              {(startTime + selectedDuration).toFixed(1)}s
            </p>
          </div>
        </div>

        <input
          type="range"
          min="0"
          max={maxStartTime}
          step="0.1"
          value={startTime}
          onChange={handleStartTimeChange}
          className="timeline-slider"
          style={{
            background: `linear-gradient(90deg, rgba(217,119,87,0.95) 0%, rgba(217,119,87,0.95) ${progressPercent}%, rgba(20,20,19,0.08) ${progressPercent}%, rgba(20,20,19,0.08) 100%)`,
          }}
        />

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="metric-card">
            <span className="metric-label">总时长</span>
            <span className="metric-value">{duration.toFixed(1)}s</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">抽帧窗口</span>
            <span className="metric-value">{selectedDuration.toFixed(1)}s</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">预计帧数</span>
            <span className="metric-value">
              {Math.max(1, Math.round(selectedDuration))}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
