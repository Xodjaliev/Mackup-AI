export enum AppMode {
  MOCKUP = 'MOCKUP',
  EDITOR = 'EDITOR',
  GENERATOR = 'GENERATOR'
}

export enum ImageSize {
  SIZE_1K = '1K',
  SIZE_2K = '2K',
  SIZE_4K = '4K'
}

export interface GeneratedImage {
  id: string;
  url: string; // Base64 data URL
  prompt: string;
  timestamp: number;
  mode: AppMode;
}

export interface MockupPreset {
  id: string;
  name: string;
  promptTemplate: string; // Template with {{logo}} placeholder context
  icon: string;
}
