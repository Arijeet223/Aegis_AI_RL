export type UserRole = "student" | "teacher";
export type RiskTier = "Safe" | "Watchlist" | "High Risk";

export interface User {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
  roll_no?: string | null;
  semester?: number | null;
}

export interface MarkingComponent {
  component_id?: string;
  subject_id?: string;
  name: string;
  weight_pct: number;
  max_marks: number;
  submitted_marks?: number | null;
  recorded_at?: string | null;
}

export interface SubjectInfo {
  subject_id: string;
  code: string;
  name: string;
  teacher_id: string;
  marking_components?: MarkingComponent[];
}

export interface RiskSummary {
  risk_prob: number;
  risk_pct: number;
  risk_tier: RiskTier;
  trend_4wk: number;
  features: Record<string, number>;
  top_drivers: string[];
  feature_importances: Record<string, number>;
}

export interface RlRecommendation {
  state_key: string;
  state_vector: number[];
  action_id: number;
  action_label: string;
  short_label: string;
  expected_lift: string;
  description: string;
  q_values: number[];
  action_probabilities: number[];
  epsilon: number;
  default_gamma: number;
}

export interface SubjectCard {
  subject_id: string;
  code: string;
  name: string;
  latest_marks: number;
  attendance_pct: number;
  weekly_study_hours: number;
  quiz_avg: number;
  assignment_completion: number;
  risk: RiskSummary;
  rl_recommendation: RlRecommendation;
  marking_components?: MarkingComponent[];
}

export interface InboxMessage {
  msg_id: string;
  sender_id: string;
  sender_name: string;
  receiver_id: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  intervention_id?: string | null;
  priority: "normal" | "attention_required";
  topic_focus: string;
  message_body: string;
  is_read: number | boolean;
  created_at: string;
  action_taken?: number | null;
  intervention_status?: string | null;
  reward?: number | null;
}

export interface StudyMaterial {
  doc_id: string;
  subject_id: string;
  subject_code?: string;
  uploader_role: UserRole;
  title: string;
  chunk_count: number;
  uploaded_at: string;
}

export interface StudentDashboardData {
  student: User;
  subjects: SubjectCard[];
  temporal_series: Array<Record<string, string | number>>;
  priority_banner: SubjectCard | null;
  inbox: InboxMessage[];
  unread_count: number;
  study_materials: StudyMaterial[];
}
