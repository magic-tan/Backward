import { useCallback, useEffect, useState } from "react";
import { useAppStore } from "./store/useAppStore";
import { UploadArea } from "./components/UploadArea";
import { PreviewArea } from "./components/PreviewArea";
import { VideoTrimmer } from "./components/VideoTrimmer";
import { ApiConfig } from "./components/ApiConfig";
import { ResultDisplay } from "./components/ResultDisplay";
import { HistoryList } from "./components/HistoryList";
import { ApiConnectionResult, HistoryItem } from "../shared/types";

type AppTab = "studio" | "history" | "settings";

const tabContent: Record<
  AppTab,
  { label: string; eyebrow: string; title: string; description: string }
> = {
  studio: {
    label: "反推提示词",
    eyebrow: "Prompt Studio",
    title: "上传素材，生成结构化反推提示词",
    description:
      "在这里完成上传、预览、视频截段与结果生成。适合一边调接口、一边快速验证图片或视频的反推效果。",
  },
  history: {
    label: "历史记录",
    eyebrow: "Archive View",
    title: "查看过往结果，快速复制与导出",
    description:
      "历史记录按时间顺序保留每次反推结果。选中后可以直接查看全文，适合做复盘、筛选和二次整理。",
  },
  settings: {
    label: "API 配置",
    eyebrow: "Connection Setup",
    title: "管理模型接入、Base URL 与测试反馈",
    description:
      "将接入配置单独收纳到一个页面，避免和反推流程混在一起。更适合排查权限、路径和模型名称问题。",
  },
};

declare global {
  interface Window {
    electronAPI: {
      selectFile: () => Promise<string | null>;
      readFileBase64: (filePath: string) => Promise<string>;
      processImage: (filePath: string, apiConfig: any) => Promise<string>;
      processVideo: (
        filePath: string,
        startTime: number,
        duration: number,
        apiConfig: any,
      ) => Promise<string>;
      getVideoDuration: (filePath: string) => Promise<number>;
      testApiConnection: (
        endpoint: string,
        apiKey: string,
        model: string,
      ) => Promise<ApiConnectionResult>;
      saveHistory: (history: any[]) => Promise<void>;
      loadHistory: () => Promise<any[]>;
      saveApiConfig: (config: any) => Promise<void>;
      loadApiConfig: () => Promise<any>;
      exportResult: (data: any, format: string) => Promise<string | null>;
      onProcessingProgress: (
        callback: (progress: number, status: string) => void,
      ) => void;
    };
  }
}

function getEndpointHost(endpoint: string): string {
  if (!endpoint.trim()) {
    return "未设置";
  }

  try {
    const normalizedEndpoint = endpoint.startsWith("http")
      ? endpoint
      : `https://${endpoint}`;
    return new URL(normalizedEndpoint).host;
  } catch {
    return endpoint;
  }
}

function formatHistoryMeta(item: HistoryItem | null): string | null {
  if (!item) {
    return null;
  }

  return `${item.fileName} · ${item.type === "video" ? "视频" : "图片"} · ${new Date(item.timestamp).toLocaleString()}`;
}

function App() {
  const {
    apiConfig,
    history,
    currentResult,
    processingState,
    setApiConfig,
    setHistory,
    addHistoryItem,
    clearHistory,
    setCurrentResult,
    setProcessingState,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<AppTab>("studio");
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    null,
  );
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoStartTime, setVideoStartTime] = useState(0);
  const [videoSelectedDuration, setVideoSelectedDuration] = useState(30);
  const [isInitialized, setIsInitialized] = useState(false);

  const selectedHistoryItem =
    history.find((item) => item.id === selectedHistoryId) ?? null;

  useEffect(() => {
    const init = async () => {
      try {
        const savedConfig = await window.electronAPI.loadApiConfig();
        if (savedConfig) {
          setApiConfig(savedConfig);
        }

        const savedHistory = await window.electronAPI.loadHistory();
        if (savedHistory) {
          setHistory(savedHistory);
        }
      } catch (error) {
        console.error("初始化失败:", error);
      }

      setIsInitialized(true);
    };

    init();
  }, [setApiConfig, setHistory]);

  useEffect(() => {
    window.electronAPI.onProcessingProgress((progress, status) => {
      setProcessingState({ progress, status });
    });
  }, [setProcessingState]);

  useEffect(() => {
    if (activeTab !== "history") {
      return;
    }

    if (history.length === 0) {
      setSelectedHistoryId(null);
      if (!selectedFilePath) {
        setCurrentResult(null);
      }
      return;
    }

    if (
      !selectedHistoryId ||
      !history.some((item) => item.id === selectedHistoryId)
    ) {
      setSelectedHistoryId(history[0].id);
      setCurrentResult(history[0].prompt);
    }
  }, [
    activeTab,
    history,
    selectedFilePath,
    selectedHistoryId,
    setCurrentResult,
  ]);

  const handleFileSelect = useCallback(async () => {
    try {
      const filePath = await window.electronAPI.selectFile();
      if (!filePath) return;

      const name = filePath.split(/[\\/]/).pop() || "";
      const isVideoFile = /\.(mp4|mov|avi|webm)$/i.test(filePath);
      const base64Url = await window.electronAPI.readFileBase64(filePath);

      setSelectedFilePath(filePath);
      setFileName(name);
      setFileUrl(base64Url);
      setIsVideo(isVideoFile);
      setSelectedHistoryId(null);
      setCurrentResult(null);
      setActiveTab("studio");

      if (isVideoFile) {
        const duration = await window.electronAPI.getVideoDuration(filePath);
        setVideoDuration(duration);
        setVideoStartTime(0);
        setVideoSelectedDuration(Math.min(30, duration));
      }
    } catch (error) {
      console.error("选择文件失败:", error);
      alert("选择文件失败，请重试");
    }
  }, [setCurrentResult]);

  const handleProcess = useCallback(async () => {
    if (!selectedFilePath) {
      alert("请先选择一个文件");
      return;
    }

    if (!apiConfig.endpoint.trim() || !apiConfig.apiKey.trim()) {
      alert("请先配置 Base URL 和 API Key");
      setActiveTab("settings");
      return;
    }

    if (!apiConfig.model.trim()) {
      alert("请先选择一个支持图像理解的模型");
      setActiveTab("settings");
      return;
    }

    setProcessingState({
      isProcessing: true,
      progress: 0,
      status: "开始处理...",
    });

    try {
      const result = isVideo
        ? await window.electronAPI.processVideo(
            selectedFilePath,
            videoStartTime,
            videoSelectedDuration,
            apiConfig,
          )
        : await window.electronAPI.processImage(selectedFilePath, apiConfig);

      setCurrentResult(result);
      setSelectedHistoryId(null);

      const historyItem: HistoryItem = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        type: isVideo ? "video" : "image",
        filePath: selectedFilePath,
        fileName: fileName || "",
        prompt: result,
      };

      const nextHistory = [historyItem, ...history];
      addHistoryItem(historyItem);
      await window.electronAPI.saveHistory(nextHistory);
      await window.electronAPI.saveApiConfig(apiConfig);
    } catch (error: any) {
      console.error("处理失败:", error);
      alert(`反推失败：${error?.message || "未知错误"}`);
    } finally {
      setProcessingState({
        isProcessing: false,
        progress: 100,
        status: "完成",
      });
    }
  }, [
    addHistoryItem,
    apiConfig,
    fileName,
    history,
    isVideo,
    selectedFilePath,
    setCurrentResult,
    setProcessingState,
    videoSelectedDuration,
    videoStartTime,
  ]);

  const handleCopy = useCallback(async () => {
    if (!currentResult) return;

    try {
      await navigator.clipboard.writeText(currentResult);
      alert("已复制到剪贴板");
    } catch (error) {
      console.error("复制失败:", error);
      alert("复制失败");
    }
  }, [currentResult]);

  const handleRetry = useCallback(() => {
    handleProcess();
  }, [handleProcess]);

  const handleExport = useCallback(
    async (format: string) => {
      const exportFileName = fileName || selectedHistoryItem?.fileName;

      if (!currentResult || !exportFileName) return;

      try {
        const savedPath = await window.electronAPI.exportResult(
          {
            fileName: exportFileName,
            prompt: currentResult,
            timestamp: Date.now(),
          },
          format,
        );

        if (savedPath) {
          alert(`已导出到: ${savedPath}`);
        }
      } catch (error) {
        console.error("导出失败:", error);
        alert("导出失败");
      }
    },
    [currentResult, fileName, selectedHistoryItem],
  );

  const handleHistorySelect = useCallback(
    (item: HistoryItem) => {
      setSelectedHistoryId(item.id);
      setCurrentResult(item.prompt);
    },
    [setCurrentResult],
  );

  const handleClearHistory = useCallback(async () => {
    if (!confirm("确定要清空历史记录吗？")) {
      return;
    }

    clearHistory();
    setSelectedHistoryId(null);
    if (!selectedFilePath) {
      setCurrentResult(null);
    }
    await window.electronAPI.saveHistory([]);
  }, [clearHistory, selectedFilePath, setCurrentResult]);

  if (!isInitialized) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center px-6">
        <div className="placeholder-panel text-center">
          <div className="mx-auto mb-5 h-14 w-14 animate-spin rounded-full border-4 border-anthropic-orange/30 border-t-anthropic-orange" />
          <p className="text-base text-anthropic-dark">正在载入工作台…</p>
        </div>
      </div>
    );
  }

  const endpointHost = getEndpointHost(apiConfig.endpoint);
  const mediaLabel = selectedFilePath
    ? isVideo
      ? "视频素材"
      : "图片素材"
    : "等待上传";
  const activeMeta = tabContent[activeTab];
  const studioResultPrompt = selectedHistoryId ? null : currentResult;
  const studioMetaText = selectedFilePath
    ? `${fileName} · ${isVideo ? "视频素材" : "图片素材"}`
    : "上传后会在这里显示生成结果。";

  return (
    <div className="app-shell">
      <div className="ambient-orb ambient-orb-a" />
      <div className="ambient-orb ambient-orb-b" />
      <div className="ambient-orb ambient-orb-c" />

      <div className="mx-auto max-w-7xl px-5 py-6 md:px-8 md:py-8">
        <section className="tab-shell">
          <div className="tab-shell-header">
            <div>
              <p className="section-eyebrow">Backward Studio</p>
              <h1 className="tab-shell-title">提示词工作台</h1>
            </div>
            <div className="tab-shell-status">
              <span>接口：{endpointHost}</span>
              <span>模型：{apiConfig.model || "未选择"}</span>
              <span>素材：{mediaLabel}</span>
            </div>
          </div>

          <div className="top-tabs">
            {(
              Object.entries(tabContent) as [
                AppTab,
                (typeof tabContent)[AppTab],
              ][]
            ).map(([tabId, meta]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`top-tab ${activeTab === tabId ? "top-tab-active" : ""}`}
              >
                <span className="top-tab-eyebrow">{meta.eyebrow}</span>
                <span className="top-tab-label">{meta.label}</span>
              </button>
            ))}
          </div>

          <div className="tab-hero-copy">
            <p className="section-eyebrow">{activeMeta.eyebrow}</p>
            <h2 className="section-title">{activeMeta.title}</h2>
            <p className="section-copy">{activeMeta.description}</p>
          </div>
        </section>

        {activeTab === "studio" && (
          <div className="mt-8 grid gap-6 xl:grid-cols-[1.08fr_0.92fr]">
            <div className="space-y-6">
              <section className="card">
                <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                  <div>
                    <p className="section-eyebrow">Prompt Workflow</p>
                    <h2 className="section-title">反推提示词</h2>
                    <p className="section-copy">
                      选择图片或视频后，在同一个视图里完成预览、裁剪和生成。适合连贯地调试反推流程。
                    </p>
                  </div>
                  <div className="status-pill">
                    {processingState.isProcessing
                      ? "正在处理"
                      : selectedFilePath
                        ? "准备就绪"
                        : "等待素材"}
                  </div>
                </div>

                <UploadArea
                  onFileSelect={handleFileSelect}
                  isProcessing={processingState.isProcessing}
                />

                <div className="mt-6 space-y-6">
                  {selectedFilePath && (
                    <PreviewArea
                      fileUrl={fileUrl}
                      fileName={fileName}
                      isVideo={isVideo}
                      onReupload={handleFileSelect}
                    />
                  )}

                  {isVideo && videoDuration > 0 && (
                    <VideoTrimmer
                      duration={videoDuration}
                      onTrimChange={(start, duration) => {
                        setVideoStartTime(start);
                        setVideoSelectedDuration(duration);
                      }}
                    />
                  )}
                </div>

                {selectedFilePath && (
                  <div className="task-card mt-6">
                    <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="field-label">本次任务</p>
                        <p className="text-lg font-semibold text-anthropic-dark">
                          {fileName} · {isVideo ? "多帧视频分析" : "单图分析"}
                        </p>
                      </div>
                      <div className="text-sm leading-7 text-anthropic-gray">
                        使用模型：
                        <span className="font-semibold text-anthropic-dark">
                          {apiConfig.model || "未选择"}
                        </span>
                      </div>
                    </div>

                    {processingState.isProcessing && (
                      <div className="mb-4">
                        <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.22em] text-anthropic-gray">
                          <span>{processingState.status}</span>
                          <span>{Math.round(processingState.progress)}%</span>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-indicator"
                            style={{ width: `${processingState.progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleProcess}
                      disabled={processingState.isProcessing}
                      className="hero-action"
                    >
                      {processingState.isProcessing
                        ? "正在生成提示词…"
                        : "开始反推提示词"}
                    </button>
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-6 xl:sticky xl:top-8 xl:self-start">
              <ResultDisplay
                prompt={studioResultPrompt}
                onCopy={handleCopy}
                onRetry={handleRetry}
                onExport={handleExport}
                isProcessing={processingState.isProcessing}
                canRetry={Boolean(selectedFilePath)}
                eyebrow="Live Result"
                title="当前生成结果"
                metaText={studioMetaText}
                emptyStateText="先在左侧上传图片或视频。生成完成后，结果会在这里实时展示。"
              />

              <section className="card">
                <p className="section-eyebrow">Quick Notes</p>
                <h3 className="section-title text-2xl">当前页提示</h3>
                <div className="mt-4 space-y-3 text-sm leading-7 text-anthropic-gray">
                  <p>
                    图片会直接走视觉理解；视频会先抽帧，再按片段顺序生成分段提示词。
                  </p>
                  <p>
                    如果按钮提示先配置接口，切到顶部的 “API 配置”
                    页签即可继续处理。
                  </p>
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === "history" && (
          <div className="mt-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <HistoryList
              history={history}
              onSelectItem={handleHistorySelect}
              onClearHistory={handleClearHistory}
              selectedId={selectedHistoryId}
            />

            <ResultDisplay
              prompt={selectedHistoryItem?.prompt ?? null}
              onCopy={handleCopy}
              onRetry={handleRetry}
              onExport={handleExport}
              isProcessing={false}
              canRetry={false}
              eyebrow="History Detail"
              title="历史详情"
              metaText={formatHistoryMeta(selectedHistoryItem)}
              emptyStateText="从左侧选择一条历史记录后，这里会显示完整结果，便于复制和导出。"
            />
          </div>
        )}

        {activeTab === "settings" && (
          <div className="mt-8 grid gap-6 xl:grid-cols-[1.14fr_0.86fr]">
            <ApiConfig config={apiConfig} onConfigChange={setApiConfig} />

            <section className="card">
              <p className="section-eyebrow">Setup Guide</p>
              <h3 className="section-title text-2xl">配置建议</h3>
              <div className="mt-5 space-y-4 text-sm leading-7 text-anthropic-gray">
                <p>
                  如果你填的是 Base URL，应用会自动补全到兼容的
                  `chat/completions` 路径。
                </p>
                <p>
                  模型名建议优先使用支持图像理解的版本；视频分析本质上也是多帧图片理解。
                </p>
                <p>
                  测试成功后会展示实际请求地址，排查时优先看路径、鉴权和模型名称是否一致。
                </p>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
