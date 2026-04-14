import { contextBridge, ipcRenderer } from "electron";
import type { ApiConnectionResult } from "../shared/types";

contextBridge.exposeInMainWorld("electronAPI", {
  selectFile: () => ipcRenderer.invoke("select-file"),
  readFileBase64: (filePath: string) =>
    ipcRenderer.invoke("read-file-base64", filePath),
  processImage: (filePath: string, apiConfig: any) =>
    ipcRenderer.invoke("process-image", filePath, apiConfig),
  processVideo: (
    filePath: string,
    startTime: number,
    duration: number,
    apiConfig: any,
  ) =>
    ipcRenderer.invoke(
      "process-video",
      filePath,
      startTime,
      duration,
      apiConfig,
    ),
  getVideoDuration: (filePath: string) =>
    ipcRenderer.invoke("get-video-duration", filePath),
  testApiConnection: (
    endpoint: string,
    apiKey: string,
    model: string,
  ): Promise<ApiConnectionResult> =>
    ipcRenderer.invoke("test-api-connection", endpoint, apiKey, model),
  saveHistory: (history: any[]) => ipcRenderer.invoke("save-history", history),
  loadHistory: () => ipcRenderer.invoke("load-history"),
  saveApiConfig: (config: any) => ipcRenderer.invoke("save-api-config", config),
  loadApiConfig: () => ipcRenderer.invoke("load-api-config"),
  exportResult: (data: any, format: string) =>
    ipcRenderer.invoke("export-result", data, format),
  onProcessingProgress: (
    callback: (progress: number, status: string) => void,
  ) => {
    ipcRenderer.on("processing-progress", (_, progress, status) =>
      callback(progress, status),
    );
  },
});
