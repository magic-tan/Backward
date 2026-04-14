import { create } from "zustand";
import {
  ApiConfig,
  HistoryItem,
  ProcessingState,
  AppState,
} from "../../shared/types";

interface AppStore extends AppState {
  setApiConfig: (config: ApiConfig) => void;
  setHistory: (history: HistoryItem[]) => void;
  addHistoryItem: (item: HistoryItem) => void;
  clearHistory: () => void;
  setCurrentFile: (file: File | null) => void;
  setCurrentResult: (result: string | null) => void;
  setProcessingState: (state: Partial<ProcessingState>) => void;
}

const initialState: AppState = {
  apiConfig: {
    endpoint: "",
    apiKey: "",
    model: "",
  },
  history: [],
  currentFile: null,
  currentResult: null,
  processingState: {
    isProcessing: false,
    progress: 0,
    status: "",
  },
};

export const useAppStore = create<AppStore>((set) => ({
  ...initialState,
  setApiConfig: (config) => set({ apiConfig: config }),
  setHistory: (history) => set({ history }),
  addHistoryItem: (item) =>
    set((state) => ({ history: [item, ...state.history] })),
  clearHistory: () => set({ history: [] }),
  setCurrentFile: (file) => set({ currentFile: file }),
  setCurrentResult: (result) => set({ currentResult: result }),
  setProcessingState: (state) =>
    set((prev) => ({
      processingState: { ...prev.processingState, ...state },
    })),
}));
