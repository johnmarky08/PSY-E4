export type AdminUserProgressSummary = {
  totalModules: number;
  startedModules: number;
  completedModules: number;
  progressPercent: number;
  challengePoints: number;
  completedChallengeAttempts: number;
};

export type AdminModuleProgress = {
  moduleId: string;
  slug: string;
  title: string;
  readingPercent: number;
  hasReadingProgress: boolean;
  challengeStarted: boolean;
  challengePassed: boolean;
  challengeBestPercent: number | null;
  completed: boolean;
  challengeAttempts: number;
};

export type AdminUserLearningProgress = {
  summary: AdminUserProgressSummary;
  modules: AdminModuleProgress[];
};
