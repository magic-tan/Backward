import { app, ipcMain, BrowserWindow, dialog } from "electron";
import Store from "electron-store";
import path from "path";
import os from "os";
import fs from "fs-extra";
import {
  getVideoDuration,
  extractFrames,
  cleanupTempDir,
} from "./videoProcessor";
import {
  normalizeApiEndpoint,
  processImageWithApi,
  processFramesWithApi,
  testApiConnection,
} from "./apiService";

const storeDirectory = path.join(app.getPath("appData"), "Backward");
fs.ensureDirSync(storeDirectory);

const store = new Store({
  cwd: storeDirectory,
  name: "config",
});

function getMainWindow(): BrowserWindow | null {
  return (
    BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null
  );
}

function getFileMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".avi") return "video/x-msvideo";
  if (ext === ".webm") return "video/webm";

  return "application/octet-stream";
}

function serializeExport(data: any, format: string): string {
  if (format === "json") {
    return JSON.stringify(data, null, 2);
  }

  if (format === "csv") {
    const fileName = `"${String(data.fileName || "").replace(/"/g, '""')}"`;
    const prompt = `"${String(data.prompt || "").replace(/"/g, '""')}"`;
    const timestamp = new Date(data.timestamp || Date.now()).toISOString();
    return `fileName,prompt,timestamp\n${fileName},${prompt},${timestamp}\n`;
  }

  return [
    `文件名: ${data.fileName || ""}`,
    `时间: ${new Date(data.timestamp || Date.now()).toLocaleString()}`,
    "",
    String(data.prompt || ""),
  ].join("\n");
}

interface ApiConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

export function setupIpcHandlers() {
  ipcMain.handle("select-file", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [
        {
          name: "Media",
          extensions: [
            "jpg",
            "jpeg",
            "png",
            "webp",
            "gif",
            "mp4",
            "mov",
            "avi",
            "webm",
          ],
        },
      ],
    });

    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle("read-file-base64", async (_, filePath: string) => {
    const fileBuffer = await fs.readFile(filePath);
    const mimeType = getFileMimeType(filePath);
    return `data:${mimeType};base64,${fileBuffer.toString("base64")}`;
  });

  ipcMain.handle("save-api-config", (_, config: any) => {
    store.set("apiConfig", config);
    return true;
  });

  ipcMain.handle("load-api-config", () => {
    return store.get("apiConfig", { endpoint: "", apiKey: "", model: "" });
  });

  ipcMain.handle("save-history", (_, history: any[]) => {
    store.set("history", history);
    return true;
  });

  ipcMain.handle("load-history", () => {
    return store.get("history", []);
  });

  ipcMain.handle("get-video-duration", async (_, filePath: string) => {
    try {
      return await getVideoDuration(filePath);
    } catch (error) {
      console.error("获取视频时长失败:", error);
      throw error;
    }
  });

  ipcMain.handle(
    "test-api-connection",
    async (_, endpoint: string, apiKey: string, model: string = "glm-4.6") => {
      const fullUrl = normalizeApiEndpoint(endpoint);
      try {
        const result = await testApiConnection(fullUrl, apiKey, model);
        return {
          ...result,
          resolvedEndpoint: fullUrl,
        };
      } catch (error) {
        console.error("测试API连接失败:", error);
        return {
          success: false,
          error:
            error instanceof Error ? error.message : "测试API连接时发生错误",
          resolvedEndpoint: fullUrl,
        };
      }
    },
  );

  ipcMain.handle(
    "process-image",
    async (_, filePath: string, apiConfig: ApiConfig) => {
      const mainWindow = getMainWindow();
      if (!mainWindow) throw new Error("No main window");
      const config = {
        ...apiConfig,
        endpoint: normalizeApiEndpoint(apiConfig.endpoint),
      };
      try {
        return await processImageWithApi(filePath, config, mainWindow);
      } catch (error) {
        console.error("处理图片失败:", error);
        throw error;
      }
    },
  );

  ipcMain.handle(
    "process-video",
    async (
      _,
      filePath: string,
      startTime: number,
      duration: number,
      apiConfig: ApiConfig,
    ) => {
      const mainWindow = getMainWindow();
      if (!mainWindow) throw new Error("No main window");
      const config = {
        ...apiConfig,
        endpoint: normalizeApiEndpoint(apiConfig.endpoint),
      };
      const tempDir = path.join(os.tmpdir(), `prompt-reverse-${Date.now()}`);

      try {
        const frames = await extractFrames(
          filePath,
          startTime,
          duration,
          tempDir,
          mainWindow,
        );
        const result = await processFramesWithApi(
          frames,
          config,
          duration,
          mainWindow,
        );

        await cleanupTempDir(tempDir);
        return result;
      } catch (error) {
        await cleanupTempDir(tempDir);
        console.error("处理视频失败:", error);
        throw error;
      }
    },
  );

  ipcMain.on("processing-progress", (_, progress: number, status: string) => {
    const mainWindow = getMainWindow();
    if (mainWindow) {
      mainWindow.webContents.send("processing-progress", progress, status);
    }
  });

  ipcMain.handle("export-result", async (_, data: any, format: string) => {
    const mainWindow = getMainWindow();
    const extension =
      format === "json" ? "json" : format === "csv" ? "csv" : "txt";
    const defaultPath = `${path.parse(data.fileName || "prompt-result").name}-prompt.${extension}`;

    const saveDialogOptions = {
      defaultPath,
      filters: [
        {
          name: extension.toUpperCase(),
          extensions: [extension],
        },
      ],
    };

    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, saveDialogOptions)
      : await dialog.showSaveDialog(saveDialogOptions);

    if (result.canceled || !result.filePath) {
      return null;
    }

    await fs.writeFile(result.filePath, serializeExport(data, format), "utf8");
    return result.filePath;
  });

  ipcMain.handle("clear-history", () => {
    store.delete("history");
    return true;
  });
}
