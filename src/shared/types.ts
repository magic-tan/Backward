export interface ApiConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

export interface ApiConnectionResult {
  success: boolean;
  status?: number;
  error?: string;
  warning?: string;
  resolvedEndpoint?: string;
}

export interface Model {
  id: string;
  name: string;
  supportsImage: boolean;
  supportsVideo: boolean;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  type: "image" | "video";
  filePath: string;
  fileName: string;
  prompt: string;
  frames?: string[];
}

export interface ProcessingState {
  isProcessing: boolean;
  progress: number;
  status: string;
}

export interface AppState {
  apiConfig: ApiConfig;
  history: HistoryItem[];
  currentFile: File | null;
  currentResult: string | null;
  processingState: ProcessingState;
}
