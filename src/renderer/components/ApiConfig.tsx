import React, { useEffect, useState } from "react";
import {
  ApiConfig as ApiConfigType,
  ApiConnectionResult,
} from "../../shared/types";

interface ApiConfigProps {
  config: ApiConfigType;
  onConfigChange: (config: ApiConfigType) => void;
}

type ProviderId = "glm" | "qwen" | "openai" | "custom";

interface ProviderModelPreset {
  id: string;
  label: string;
  note: string;
}

interface ProviderPreset {
  id: ProviderId;
  label: string;
  baseUrl: string;
  note: string;
  models: ProviderModelPreset[];
}

const providerPresets: ProviderPreset[] = [
  {
    id: "glm",
    label: "GLM",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    note: "适合智谱视觉模型；会自动补全到 chat/completions。",
    models: [
      {
        id: "glm-4v-plus",
        label: "glm-4v-plus",
        note: "官方视觉模型，适合图片与多帧分析",
      },
    ],
  },
  {
    id: "qwen",
    label: "Qwen",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    note: "兼容 OpenAI 协议，推荐使用视觉模型系列。",
    models: [
      { id: "qwen-vl-max", label: "qwen-vl-max", note: "效果优先" },
      { id: "qwen-vl-plus", label: "qwen-vl-plus", note: "速度与质量平衡" },
      {
        id: "qwen2.5-vl-72b-instruct",
        label: "qwen2.5-vl-72b-instruct",
        note: "通用视觉理解",
      },
    ],
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    note: "支持直接填 baseURL，应用会自动补全请求路径。",
    models: [
      { id: "gpt-4o", label: "gpt-4o", note: "图像理解质量优先" },
      { id: "gpt-4o-mini", label: "gpt-4o-mini", note: "更省成本、响应更快" },
    ],
  },
  {
    id: "custom",
    label: "Custom",
    baseUrl: "",
    note: "任何兼容 OpenAI Chat Completions 的多模态服务都可以接入。",
    models: [],
  },
];

const legacyModelIds = new Set([
  "",
  "model1",
  "glm-4.6",
  "glm-4.5-flash",
  "glm-4-flash",
  "GLM-5V",
  "GLM-4V",
  "Qwen3.5-Omni-Plus",
  "Qwen3-Omni",
  "Qwen2.5-VL",
  "GPT-4V",
]);

const modelAliases: Record<string, string> = {
  "GPT-4o": "gpt-4o",
  "GPT-4o-mini": "gpt-4o-mini",
};

function detectProvider(url: string, key: string): ProviderId | null {
  const combined = `${url} ${key}`.toLowerCase();

  if (combined.includes("bigmodel") || combined.includes("zhipu")) {
    return "glm";
  }

  if (
    combined.includes("dashscope") ||
    combined.includes("qwen") ||
    combined.includes("tongyi")
  ) {
    return "qwen";
  }

  if (combined.includes("openai") || key.startsWith("sk-")) {
    return "openai";
  }

  return null;
}

export const ApiConfig: React.FC<ApiConfigProps> = ({
  config,
  onConfigChange,
}) => {
  const [isTesting, setIsTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<ApiConnectionResult | null>(
    null,
  );

  const detectedProvider = detectProvider(config.endpoint, config.apiKey);
  const activePreset =
    providerPresets.find((item) => item.id === detectedProvider) ??
    providerPresets.find((item) => item.id === "custom")!;
  const recommendedModels = activePreset.models;
  const hasCodingPlanHint = config.endpoint
    .toLowerCase()
    .includes("/api/coding/");

  useEffect(() => {
    const aliasedModel = modelAliases[config.model];
    if (aliasedModel && aliasedModel !== config.model) {
      onConfigChange({ ...config, model: aliasedModel });
      return;
    }

    if (!recommendedModels.length) {
      return;
    }

    if (
      legacyModelIds.has(config.model) &&
      recommendedModels[0].id !== config.model
    ) {
      onConfigChange({ ...config, model: recommendedModels[0].id });
    }
  }, [config, onConfigChange, recommendedModels]);

  const updateConfig = (patch: Partial<ApiConfigType>) => {
    onConfigChange({ ...config, ...patch });
    setTestFeedback(null);
  };

  const fillProviderPreset = (preset: ProviderPreset) => {
    updateConfig({
      endpoint: preset.baseUrl || config.endpoint,
      model: preset.models[0]?.id || config.model,
    });
  };

  const handleTestApi = async () => {
    const endpoint = config.endpoint.trim();
    const apiKey = config.apiKey.trim();
    const model = config.model.trim() || recommendedModels[0]?.id || "";

    if (!endpoint || !apiKey) {
      setTestFeedback({
        success: false,
        error: "请先填写 Base URL 和 API Key",
      });
      return;
    }

    if (!model) {
      setTestFeedback({
        success: false,
        error: "请先填写一个支持图像理解的模型名称",
      });
      return;
    }

    if (model !== config.model) {
      onConfigChange({ ...config, model });
    }

    setIsTesting(true);
    setTestFeedback(null);

    try {
      const result = await window.electronAPI.testApiConnection(
        endpoint,
        apiKey,
        model,
      );
      setTestFeedback(result);

      if (result.success) {
        try {
          await window.electronAPI.saveApiConfig({
            endpoint,
            apiKey,
            model,
          });
        } catch (saveError: any) {
          setTestFeedback({
            ...result,
            warning: `连接已成功，但本地保存配置失败：${saveError?.message || "未知错误"}`,
          });
        }
      }
    } catch (error: any) {
      setTestFeedback({ success: false, error: error.message || "未知错误" });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <section className="card accent-card">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <p className="section-eyebrow">Connection Studio</p>
          <h2 className="section-title">API 配置</h2>
          <p className="section-copy">
            支持直接填写 Base URL，也支持完整的 `chat/completions`
            endpoint。应用会在主进程里自动补全最终请求地址。
          </p>
        </div>
        <div className="status-pill">
          {detectedProvider ? `${activePreset.label} 已识别` : "自动识别供应商"}
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-4">
        {providerPresets.map((preset) => {
          const isActive = preset.id === activePreset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => fillProviderPreset(preset)}
              className={`provider-chip ${isActive ? "provider-chip-active" : ""}`}
            >
              <span className="text-sm font-semibold">{preset.label}</span>
              <span className="text-xs text-white/72">{preset.note}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <div>
            <label className="field-label">Base URL / Endpoint</label>
            <input
              type="text"
              value={config.endpoint}
              onChange={(event) =>
                updateConfig({ endpoint: event.target.value })
              }
              placeholder={activePreset.baseUrl || "https://api.openai.com/v1"}
              className="input-field"
            />
            <p className="field-note">
              例如 `{activePreset.baseUrl || "https://api.openai.com/v1"}
              `，也可以直接填到 `/chat/completions`。
            </p>
          </div>

          <div>
            <label className="field-label">API Key</label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(event) => updateConfig({ apiKey: event.target.value })}
              placeholder="sk-..."
              className="input-field"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label className="field-label">视觉模型</label>
              {recommendedModels.length > 0 && (
                <span className="text-xs uppercase tracking-[0.24em] text-anthropic-gray">
                  Recommended
                </span>
              )}
            </div>

            <input
              type="text"
              value={config.model}
              onChange={(event) => updateConfig({ model: event.target.value })}
              placeholder={recommendedModels[0]?.id || "请输入模型名称"}
              className="input-field"
            />

            {recommendedModels.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {recommendedModels.map((modelPreset) => {
                  const isActive = config.model === modelPreset.id;
                  return (
                    <button
                      key={modelPreset.id}
                      type="button"
                      onClick={() => updateConfig({ model: modelPreset.id })}
                      className={`choice-chip ${isActive ? "choice-chip-active" : ""}`}
                    >
                      {modelPreset.label}
                    </button>
                  );
                })}
              </div>
            )}

            <p className="field-note">
              优先使用支持图像理解的模型。视频会先抽帧，再按多张图片发送给模型。
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleTestApi}
              disabled={
                isTesting || !config.endpoint.trim() || !config.apiKey.trim()
              }
              className="btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isTesting ? "正在测试连接..." : "测试 API 连接"}
            </button>
          </div>
        </div>

        <div className="surface-panel">
          <div className="space-y-4">
            <div>
              <p className="field-label">推荐说明</p>
              <p className="text-sm leading-7 text-anthropic-gray">
                {activePreset.note}
              </p>
            </div>

            {hasCodingPlanHint && (
              <div className="callout callout-warning">
                当前地址看起来像智谱 Coding Plan
                文本接口。这个应用要处理图片/视频，建议改成支持视觉模型的
                `https://open.bigmodel.cn/api/paas/v4`。
              </div>
            )}

            {testFeedback ? (
              <div
                className={`callout ${testFeedback.success ? "callout-success" : "callout-danger"}`}
              >
                <p className="font-semibold">
                  {testFeedback.success ? "连接已建立" : "连接失败"}
                </p>
                <p className="mt-2 text-sm leading-7">
                  {testFeedback.success
                    ? testFeedback.warning ||
                      "接口可访问，后续会按图像理解请求格式发起调用。"
                    : testFeedback.error || "未知错误"}
                </p>
                {testFeedback.resolvedEndpoint && (
                  <p className="mt-3 break-all text-xs leading-6 text-anthropic-gray">
                    实际请求地址：{testFeedback.resolvedEndpoint}
                  </p>
                )}
              </div>
            ) : (
              <div className="placeholder-panel">
                测试后会在这里显示实际请求地址和服务端返回信息，方便定位是 Base
                URL、鉴权还是模型问题。
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
