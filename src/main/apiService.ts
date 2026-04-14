import fs from "fs-extra";
import path from "path";
import https from "https";
import http from "http";
import { URL } from "url";
import { BrowserWindow } from "electron";

interface ApiConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

interface ApiResponse {
  status: number;
  data: any;
}

function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "");

  if (!trimmed || trimmed === "/") {
    return "/v1/chat/completions";
  }

  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed;
  }

  return `${trimmed}/chat/completions`.replace(/\/{2,}/g, "/");
}

export function normalizeApiEndpoint(input: string): string {
  const trimmed = input.trim();

  if (!trimmed) {
    return "";
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  const parsedUrl = new URL(withProtocol);
  parsedUrl.pathname = normalizePathname(parsedUrl.pathname);
  return parsedUrl.toString();
}

function extractApiErrorMessage(data: any, fallback: string): string {
  if (typeof data === "string" && data.trim()) {
    return data;
  }

  if (typeof data === "object" && data) {
    return (
      data.error?.message ||
      data.message ||
      data.msg ||
      data.error?.code ||
      fallback
    );
  }

  return fallback;
}

function classifyNetworkError(error: Error): string {
  const message = error.message || "网络错误";

  if (message === "API请求超时" || message.includes("ETIMEDOUT")) {
    return "连接超时，请检查网络、代理或服务响应速度";
  }

  if (message.includes("ENOTFOUND")) {
    return "域名无法解析，请检查 Base URL 是否正确";
  }

  if (message.includes("ECONNREFUSED")) {
    return "连接被拒绝，请确认服务地址、端口和本地代理设置";
  }

  if (
    message.includes("CERT_") ||
    message.includes("self-signed certificate")
  ) {
    return "TLS/证书校验失败，请检查 HTTPS 证书或代理设置";
  }

  return message;
}

const imagePromptTemplate = `请直接输出一份适用于文生图的图片提示词拆解结果，并严格遵守下面规则：

1. 只允许输出以下四项：
主体：...
场景：...
构图：...
风格：...

2. 不要输出任何前言、角色说明、总结、分隔线、Markdown 标题、免责声明或追问。
3. 不要输出“作为AI视觉逆向工程师”之类的开场白。
4. 不要输出技术参数建议、技术细节、高级优化建议、变体建议。
5. 不要输出相机参数、采样参数、种子值、步数、渲染器、负面提示词等技术项。
6. 内容要紧贴图片本身，描述清楚人物/物体、环境、构图、光线、色彩和质感。`;

function buildVideoPromptTemplate(clipDuration: number): string {
  const formattedDuration = clipDuration.toFixed(1);

  return `请对上传的视频进行逐段提示词反推，并严格按照以下要求输出：

1. 分段规则：
   - 仅分析这次反推的视频片段，总时长为 ${formattedDuration} 秒
   - 按时间顺序完整覆盖整个片段，禁止漏段、跳段或重复
   - 最后一段的结束时间必须严格等于 ${formattedDuration} 秒
   - 禁止输出超出本次反推视频时长的时间段
   - 时间格式统一为：00:00.0-00:02.5

2. 每一段必须包含以下四项，且名称必须完全一致：
   - 主体：人物/物体/动作
   - 场景：环境、光线、色调
   - 镜头：景别、运镜、视角、构图
   - 风格：画质、氛围、质感

3. 输出格式必须严格如下：
【00:00.0-00:02.0】
主体：...
场景：...
镜头：...
风格：...

【00:02.0-00:04.0】
主体：...
场景：...
镜头：...
风格：...

4. 不要输出前言、总结、解释、额外建议或任何与模板无关的文字。`;
}

function cleanImageResult(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const cleanedLines: string[] = [];
  let isSkippingSection = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      if (!isSkippingSection) {
        cleanedLines.push(line);
      }
      continue;
    }

    if (
      trimmed.includes("作为AI视觉逆向工程师") ||
      trimmed.includes(
        "适用于Stable Diffusion、Midjourney、DALL·E等主流模型",
      ) ||
      /^[-—]{3,}$/.test(trimmed)
    ) {
      continue;
    }

    if (trimmed.startsWith("如需生成同系列不同姿态")) {
      break;
    }

    if (/^(技术参数建议|技术细节|高级优化建议)\s*[:：]?/.test(trimmed)) {
      isSkippingSection = true;
      continue;
    }

    if (isSkippingSection) {
      if (/^(主体|场景|构图|风格)\s*[:：]/.test(trimmed)) {
        isSkippingSection = false;
      } else {
        continue;
      }
    }

    cleanedLines.push(line);
  }

  return cleanedLines.join("\n").trim();
}

function getImageMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

function nativeHttpPost(
  urlStr: string,
  body: any,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<ApiResponse> {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(urlStr);
      const bodyStr = JSON.stringify(body);
      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (parsedUrl.protocol === "https:" ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: "POST",
        headers: {
          ...headers,
          "Content-Length": Buffer.byteLength(bodyStr),
        },
      };

      const lib = parsedUrl.protocol === "https:" ? https : http;
      const req = lib.request(options, (res) => {
        let data = "";
        res.on("data", (chunk: string) => {
          data += chunk;
        });
        res.on("end", () => {
          let parsed: any = data;
          try {
            parsed = JSON.parse(data);
          } catch {}
          resolve({ status: res.statusCode || 0, data: parsed });
        });
      });

      req.on("error", (err: Error) => {
        reject(err);
      });
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        reject(new Error("API请求超时"));
      });
      req.write(bodyStr);
      req.end();
    } catch (error) {
      reject(
        new Error(
          `请求构建失败: ${error instanceof Error ? error.message : "未知错误"}`,
        ),
      );
    }
  });
}

async function retryApiRequest(
  url: string,
  body: any,
  headers: Record<string, string>,
  timeoutMs: number,
  maxRetries: number = 3,
): Promise<ApiResponse> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await nativeHttpPost(url, body, headers, timeoutMs);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("未知错误");

      if (
        attempt < maxRetries - 1 &&
        (lastError.message.includes("超时") ||
          lastError.message.includes("网络错误") ||
          lastError.message.includes("ECONN"))
      ) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        throw lastError;
      }
    }
  }

  throw lastError || new Error("请求失败");
}

export async function processImageWithApi(
  filePath: string,
  apiConfig: ApiConfig,
  mainWindow: BrowserWindow,
): Promise<string> {
  if (mainWindow) {
    mainWindow.webContents.send("processing-progress", 30, "正在读取图片...");
  }

  try {
    const stats = await fs.stat(filePath);
    const fileSizeInMB = stats.size / (1024 * 1024);
    if (fileSizeInMB > 20) {
      throw new Error("文件大小超过20MB，请选择更小的文件");
    }

    const imageBuffer = await fs.readFile(filePath);
    const base64Image = imageBuffer.toString("base64");
    const mimeType = getImageMimeType(filePath);
    const dataUrl = `data:${mimeType};base64,${base64Image}`;

    if (mainWindow) {
      mainWindow.webContents.send(
        "processing-progress",
        50,
        "正在调用AI模型...",
      );
    }

    const requestBody = {
      model: apiConfig.model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: imagePromptTemplate },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      max_tokens: 4096,
      temperature: 0.7,
    };

    const { status, data } = await retryApiRequest(
      apiConfig.endpoint,
      requestBody,
      {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiConfig.apiKey}`,
      },
      120000,
    );

    if (status >= 400) {
      const errMsg =
        typeof data === "object"
          ? data.error?.message || data.message || JSON.stringify(data)
          : String(data);
      throw new Error(`API返回错误(${status}): ${errMsg}`);
    }

    if (mainWindow) {
      mainWindow.webContents.send("processing-progress", 100, "完成!");
    }

    const result = data;
    if (result.choices && result.choices.length > 0) {
      const content =
        result.choices[0].message?.content ||
        result.choices[0].text ||
        "未获取到提示词";
      return cleanImageResult(content);
    }
    if (result.prompt) return cleanImageResult(result.prompt);
    if (result.result) return cleanImageResult(result.result);
    if (typeof result === "string") return cleanImageResult(result);
    return cleanImageResult(JSON.stringify(result));
  } catch (error) {
    if (mainWindow) {
      mainWindow.webContents.send("processing-progress", 100, "处理失败");
    }
    throw error;
  }
}

export async function processFramesWithApi(
  framePaths: string[],
  apiConfig: ApiConfig,
  clipDuration: number,
  mainWindow: BrowserWindow,
): Promise<string> {
  const totalFrames = framePaths.length;

  if (mainWindow) {
    mainWindow.webContents.send(
      "processing-progress",
      50,
      "正在调用AI模型处理视频帧...",
    );
  }

  try {
    const contentParts: any[] = [
      { type: "text", text: buildVideoPromptTemplate(clipDuration) },
    ];

    for (let i = 0; i < framePaths.length; i++) {
      if (mainWindow) {
        const progress = 50 + (i / totalFrames) * 45;
        mainWindow.webContents.send(
          "processing-progress",
          progress,
          `正在处理第 ${i + 1}/${totalFrames} 帧...`,
        );
      }

      const frameBuffer = await fs.readFile(framePaths[i]);
      const base64Frame = frameBuffer.toString("base64");
      const mimeType = getImageMimeType(framePaths[i]);
      const dataUrl = `data:${mimeType};base64,${base64Frame}`;

      contentParts.push({
        type: "image_url",
        image_url: { url: dataUrl },
      });
    }

    const requestBody = {
      model: apiConfig.model,
      messages: [{ role: "user", content: contentParts }],
      max_tokens: 4096,
      temperature: 0.7,
    };

    const { status, data } = await retryApiRequest(
      apiConfig.endpoint,
      requestBody,
      {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiConfig.apiKey}`,
      },
      180000,
    );

    if (status >= 400) {
      const errMsg =
        typeof data === "object"
          ? data.error?.message || data.message || JSON.stringify(data)
          : String(data);
      throw new Error(`API返回错误(${status}): ${errMsg}`);
    }

    if (mainWindow) {
      mainWindow.webContents.send("processing-progress", 100, "完成!");
    }

    const result = data;
    if (result.choices && result.choices.length > 0) {
      return result.choices[0].message?.content || result.choices[0].text || "";
    }
    if (result.prompt) return result.prompt;
    if (result.result) return result.result;
    if (typeof result === "string") return result;
    return "未获取到提示词";
  } catch (error) {
    if (mainWindow) {
      mainWindow.webContents.send("processing-progress", 100, "处理失败");
    }
    throw error;
  }
}

export async function testApiConnection(
  endpoint: string,
  apiKey: string,
  model: string = "glm-4.6",
): Promise<{
  success: boolean;
  error?: string;
  status?: number;
  warning?: string;
}> {
  try {
    const requestBody = {
      model: model,
      messages: [{ role: "user", content: "hi" }],
      max_tokens: 5,
    };

    const { status, data } = await nativeHttpPost(
      endpoint,
      requestBody,
      {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      15000,
    );

    if (status >= 200 && status < 300) {
      return { success: true, status };
    }
    if (status === 400 || status === 422) {
      return {
        success: true,
        status,
        warning: extractApiErrorMessage(
          data,
          "接口已连通，但当前模型或请求参数可能不匹配，请确认视觉模型名称",
        ),
      };
    }
    if (status === 401) {
      const errMsg = extractApiErrorMessage(data, "API Key 无效或没有权限");
      return { success: false, error: `认证失败(401): ${errMsg}` };
    }
    if (status === 404) {
      return {
        success: false,
        error:
          "接口地址不可用（404），请确认 Base URL 或完整 endpoint 是否正确",
      };
    }
    if (status === 429) {
      const errMsg = extractApiErrorMessage(data, "请求过于频繁");
      return { success: false, error: errMsg };
    }
    const msg = extractApiErrorMessage(data, `HTTP ${status}`);
    return { success: false, error: msg };
  } catch (error: any) {
    const normalizedError =
      error instanceof Error ? error : new Error("网络错误");
    return { success: false, error: classifyNetworkError(normalizedError) };
  }
}
