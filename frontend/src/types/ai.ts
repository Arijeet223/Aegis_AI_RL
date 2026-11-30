import type { RiskTier, RlRecommendation, SubjectInfo } from "./core";

export interface BellCurveMarker {
  student_id: string;
  name: string;
  roll_no: string;
  score: number;
  density: number;
  risk_tier: RiskTier;
  risk_pct: number;
}

export interface BellCurveData {
  mean: number;
  std: number;
  tail_cutoff: number;
  curve: Array<{ score: number; density: number }>;
  markers: BellCurveMarker[];
}

export interface RosterStudent {
  student_id: string;
  name: string;
  roll_no: string;
  email: string;
  marks: number;
  attendance_pct: number;
  quiz_avg: number;
  weekly_study_hours: number;
  trend_4wk: number;
  risk_prob: number;
  risk_pct: number;
  risk_tier: RiskTier;
  top_drivers: string[];
  state_vector: number[];
  rl_recommendation: RlRecommendation;
}

export interface RlActionMeta {
  id: number;
  code: string;
  label: string;
  short_label: string;
  cost: number;
  expected_lift: string;
  description: string;
}

export interface RlLogEntry {
  intervention_id: string;
  student_name: string;
  subject_code: string;
  action_taken: number;
  action_label: string;
  discount_factor: number;
  baseline_score: number;
  followup_score: number | null;
  reward: number | null;
  status: string;
  q_values: number[];
}

export interface TeacherDashboardData {
  subjects: SubjectInfo[];
  active_subject: SubjectInfo;
  bell_curve: BellCurveData;
  roster: RosterStudent[];
  cohort_summary: { total: number; high_risk: number; watchlist: number; safe: number };
  rl_diagnostics: {
    episodes_trained: number;
    alpha: number;
    default_gamma: number;
    epsilon: number;
    actions: RlActionMeta[];
    recent_logs: RlLogEntry[];
  };
}

export interface OcrEntry {
  subject_code: string;
  subject_name: string;
  marks: number;
  attendance: number;
  confidence: number;
}

export interface OcrStagingResponse {
  staging_id: string;
  filename: string;
  raw_text: string;
  parser_mode: string;
  ocr_warning?: string | null;
  confidence_score: number;
  entries: OcrEntry[];
}

export interface RlSimulationResult {
  intervention_id: string;
  state_key: string;
  action_taken: number;
  action_label: string;
  gamma: number;
  compliance: string;
  baseline_marks: number;
  followup_marks: number;
  followup_quiz: number;
  reward: number;
  action_cost: number;
  q_before: number[];
  q_after: number[];
  action_probabilities: number[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  topic: string;
}

export interface RagCitation {
  title: string;
  role_tag: string;
}
