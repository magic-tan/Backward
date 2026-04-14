# 提示词反推工具

一个用于反推图片和视频提示词的跨平台桌面应用。

## 功能特性

- 🖼️ 支持图片反推提示词
- 🎬 支持视频反推提示词（30秒限制）
- ⚙️ 可配置API端点
- 💾 历史记录管理
- 📋 一键复制提示词
- 🔄 重新反推功能
- 📤 多种格式导出（TXT/JSON/CSV）

## 技术栈

- Electron + React + Vite
- Tailwind CSS
- FFmpeg（视频处理）
- Zustand（状态管理）

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动示例API服务器（用于测试）

打开一个新终端，运行：

```bash
npm install express body-parser
node example-api-server.js
```

### 3. 开发模式运行

```bash
npm run dev
```

### 4. 在应用中配置API

- API端点: `http://localhost:3000/predict`
- API密钥: `test-key`（任意字符串）

## 构建应用

```bash
npm run electron:build
```

## API 接口规范

应用需要一个自定义API接口来反推提示词，API需要满足以下规范：

### 请求格式

```json
{
  "image": "base64编码的图片数据",
  "type": "image" // 或 "video_frame"
}
```

### 响应格式

```json
{
  "prompt": "反推得到的提示词"
}
```

或

```json
{
  "result": "反推得到的提示词"
}
```

## 使用说明

1. 配置API端点和密钥
2. 上传图片或视频文件
3. 如果是视频，选择30秒的片段
4. 点击"开始反推提示词"
5. 查看、复制或导出结果

## 项目结构

```
Backward/
├── src/
│   ├── main/           # Electron主进程
│   │   ├── main.ts
│   │   ├── preload.ts
│   │   ├── ipc.ts
│   │   ├── videoProcessor.ts
│   │   └── apiService.ts
│   ├── renderer/       # React渲染进程
│   │   ├── components/
│   │   ├── store/
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── shared/         # 共享类型
└── example-api-server.js  # 示例API服务器
```

## 注意事项

- 视频最大处理30秒
- 视频按1fps提取帧进行逐帧处理
- 确保API端点可以访问
- API密钥会安全地保存在本地
