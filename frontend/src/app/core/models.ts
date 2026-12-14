export interface Clinic {
  id: number;
  name: string;
  branch: string;
  address: string;
  phone: string;
  email: string;
  is_active: boolean;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'ADMIN' | 'DENTIST' | 'RECEPTION';
  role_display: string;
  phone: string;
  avatar_url: string;
  professional: {
    id: number;
    specialty: string;
    license_number: string;
    clinic: number | null;
  } | null;
}

export interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface Patient {
  id: number;
  clinic: number;
  first_name: string;
  last_name: string;
  full_name: string;
  initials: string;
  document_type: 'CI' | 'NIT' | 'PASSPORT';
  document_type_display: string;
  document_number: string;
  birth_date: string | null;
  age: number | null;
  phone: string;
  email: string;
  address: string;
  city: string;
  insurance_provider: string;
  insurance_discount_percent: number;
  allergies: string;
  medical_notes: string;
  is_active: boolean;
}

export interface Treatment {
  id: number;
  code: string;
  name: string;
  description: string;
  category: Category;
  category_display: string;
  price: number;
  duration_minutes: number;
  technique: string;
  is_active: boolean;
}

export type Category =
  | 'ALL'
  | 'PREVENCION'
  | 'OPERATORIA'
  | 'ENDODONCIA'
  | 'ESTETICA'
  | 'PROTESIS'
  | 'CIRUGIA'
  | 'IMPLANTOLOGIA'
  | 'ORTODONCIA'
  | 'PERIODONCIA'
  | 'OTROS';

export type ItemStatus = 'COMPLETED' | 'IN_PROGRESS' | 'LAB' | 'PENDING' | 'CANCELLED';

export interface BudgetItem {
  id: number;
  treatment: Treatment;
  treatment_id: number;
  code: string;
  name: string;
  category: Category;
  category_display: string;
  tooth: string;
  tooth_display: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  gross_subtotal: number;
  discount_amount: number;
  subtotal: number;
  technique: string;
  status: ItemStatus;
  status_display: string;
  notes: string;
  order: number;
}

export interface PaymentBrief {
  id: number;
  amount: number;
  method: string;
  method_display: string;
  reference: string;
  paid_at: string;
}

export type InstallmentStatus = 'PAID' | 'PARTIAL' | 'OVERDUE' | 'PENDING';

export interface Installment {
  id: number;
  number: number;
  label: string;
  due_date: string;
  amount: number;
  paid_amount: number;
  outstanding: number;
  status: InstallmentStatus;
  status_display: string;
  notes: string;
  last_payment: PaymentBrief | null;
  order: number;
}

export interface Payment {
  id: number;
  installment: number | null;
  installment_number: number | null;
  amount: number;
  method: string;
  method_display: string;
  reference: string;
  paid_at: string;
  notes: string;
  created_at: string;
}

export interface LabOrder {
  id: number;
  code: string;
  lab_name: string;
  description: string;
  sent_date: string | null;
  due_date: string | null;
  status: 'SENT' | 'IN_PROGRESS' | 'RECEIVED' | 'DELIVERED' | 'CANCELLED';
  status_display: string;
  cost: number;
  prepaid_percent: number;
  item_tooth: string | null;
  item_name: string | null;
}

export interface BudgetSummary {
  gross_total: number;
  discount_total: number;
  total: number;
  paid_total: number;
  balance: number;
  paid_percent: number;
  pending_percent: number;
  item_count: number;
  installment_count: number;
}

export interface BudgetAudit {
  created_at: string;
  updated_at: string;
  valid_days: number | null;
}

export interface Professional {
  id: number;
  full_name: string;
  email?: string;
  clinic?: Clinic | null;
  specialty: string;
  license_number: string;
  color?: string;
}

export interface Budget {
  id: number;
  code: string;
  status: string;
  status_display: string;
  issue_date: string;
  valid_until: string | null;
  approved_at: string | null;
  coverage_name: string;
  coverage_percent: number;
  notes: string;
  patient: Patient;
  clinic: Clinic;
  professional: Professional | null;
  items: BudgetItem[];
  installments: Installment[];
  payments: Payment[];
  lab_orders: LabOrder[];
  summary: BudgetSummary;
  audit: BudgetAudit;
}

export interface BudgetList {
  id: number;
  code: string;
  status: string;
  status_display: string;
  issue_date: string;
  valid_until: string | null;
  patient: number;
  patient_name: string;
  patient_document: string;
  professional_name: string;
  total: number;
  paid_total: number;
  balance: number;
  paid_percent: number;
  item_count: number;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AddBudgetItemPayload {
  treatment: number;
  tooth: string;
  quantity: number;
  discount_percent: number;
  technique: string;
  status: ItemStatus;
  notes?: string;
}

export interface RegisterPaymentPayload {
  installment: number;
  amount: number;
  method: string;
  reference: string;
  paid_at: string;
  notes?: string;
}

export type RadiographStudyType =
  | 'PANORAMIC'
  | 'PERIAPICAL'
  | 'BITEWING'
  | 'OCCLUSAL'
  | 'CBCT'
  | 'OTHER';

export interface Radiograph {
  id: number;
  patient: number;
  patient_name: string;
  patient_document: string;
  title: string;
  study_type: RadiographStudyType;
  study_type_display: string;
  tooth: string;
  tooth_display: string;
  taken_at: string;
  file_url: string | null;
  file_name: string;
  file_size: number;
  file_size_display: string;
  mime_type: string;
  is_image: boolean;
  notes: string;
  findings: string;
  uploaded_by: number | null;
  uploaded_by_name: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface RadiographStats {
  total: number;
  patients: number;
  by_type: Partial<Record<RadiographStudyType, number>>;
  latest: Radiograph | null;
}

export interface UploadRadiographPayload {
  patient: number;
  title: string;
  study_type: RadiographStudyType;
  tooth: string;
  taken_at: string;
  notes: string;
  findings: string;
  file: File;
}

export type ClinicalNoteSource = 'VOICE' | 'MANUAL';

export interface ClinicalNote {
  id: number;
  patient: number;
  patient_name: string;
  patient_document: string;
  budget: number | null;
  budget_code: string | null;
  author: number | null;
  author_name: string;
  title: string;
  text: string;
  source: ClinicalNoteSource;
  source_display: string;
  audio_url: string | null;
  audio_name: string;
  audio_size: number;
  audio_size_display: string;
  audio_duration: number | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateClinicalNotePayload {
  patient: number;
  budget?: number | null;
  title?: string;
  text: string;
}

export interface UpdateClinicalNotePayload {
  title?: string;
  text?: string;
}

export interface DictateClinicalNotePayload {
  patient: number;
  budget?: number | null;
  title?: string;
  audio: Blob;
  filename?: string;
}

export interface PatientPayload {
  clinic?: number;
  first_name: string;
  last_name: string;
  document_type: 'CI' | 'NIT' | 'PASSPORT';
  document_number: string;
  birth_date: string | null;
  phone: string;
  email: string;
  address: string;
  city: string;
  insurance_provider: string;
  insurance_discount_percent: number;
  allergies: string;
  medical_notes: string;
  is_active: boolean;
}

export type AppointmentStatus =
  | 'SCHEDULED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED';

export interface Appointment {
  id: number;
  clinic: number;
  patient: number;
  patient_name: string;
  patient_document: string;
  patient_phone: string;
  professional: number | null;
  professional_name: string | null;
  professional_color: string;
  treatment: number | null;
  treatment_name: string | null;
  budget: number | null;
  start_at: string;
  end_at: string;
  duration_minutes: number;
  status: AppointmentStatus;
  status_display: string;
  notes: string;
  created_by: number | null;
  created_by_name: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppointmentPayload {
  patient: number;
  professional?: number | null;
  treatment?: number | null;
  budget?: number | null;
  start_at: string;
  duration_minutes: number;
  status?: AppointmentStatus;
  notes?: string;
}
