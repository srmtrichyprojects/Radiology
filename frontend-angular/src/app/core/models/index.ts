export interface User {
  id: number | string;
  employee_id?: string | null;
  name: string;
  email: string;
  role: string;
  password?: string;
  department?: string;
  phone?: string;
  phone_number?: string;
  status?: string;
  is_active?: boolean;
  active?: boolean;
  average_scans_per_day?: number | null;
  scanCount?: number | null;
  assignedRoom?: string | null;
  doctorId?: string;
  doctorName?: string;
  loginLogId?: number | string | null;
  authProvider?: 'supabase' | 'mock' | 'api';
  userId?: string;
}

export interface Patient {
  id: number | string;
  uhid: string;
  name: string;
  age?: number | string;
  gender?: string;
  mobile?: string;
  email?: string;
  address?: string;
  patientSource?: string;
  mobility?: string;
  referringDoctor?: string;
  purposeOfScan?: string;
  suspectedPathology?: string;
  clinicalNotes?: string;
  priority?: 'P1' | 'P2' | 'P3' | 'P4';
  scheduledDate?: string;
  billNumber?: string;
  tokenNumber?: string;
  uploadedBill?: any;
}

export interface Room {
  id: string;
  name: string;
  modality: string;
  status: string;
  radiologist?: string;
  approvalStatus?: string;
  blockReason?: string;
}

export interface Machine {
  id: string;
  name: string;
  modality: string;
  room: string;
  status: string;
  doctor?: string;
  approvalStatus?: string;
  lockReason?: string;
  assignedRoomId?: string;
}

export interface Protocol {
  id: string;
  name: string;
  duration: number;
  modality_id?: string;
}

export interface Modality {
  id: string;
  name: string;
  color?: string;
  protocols?: Protocol[];
}

export interface Token {
  id: string | number;
  token_number?: string;
  tokenNumber?: string;
  patient_id?: number | string;
  patientId?: number | string;
  room_id?: string;
  roomId?: string;
  machine_id?: string;
  machineId?: string;
  modality_id?: string;
  modalityId?: string;
  protocol_id?: string;
  protocolId?: string;
  doctor_id?: string;
  doctorId?: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'waiting' | 'called' | 'active' | 'completed' | 'no-show' | 'scheduled' | 'pending';
  timeStarted?: string;
  estimatedWait?: string;
  createdAt?: string;
  created_at?: string;
  scheduled_date?: string;
  sequence_date?: string;
  patient?: Patient;
  patients?: Patient;
  rooms?: Room;
  machines?: Machine;
}

export interface LockRequest {
  requestId: string;
  targetId: string;
  targetName: string;
  reason: string;
  requestedBy: string;
  requestedDate: string;
  status: string;
  approvedBy?: string;
  approvalDate?: string;
  remarks?: string;
}

export interface WorkLog {
  id: string | number;
  userId?: string | number;
  doctorId?: string;
  doctorName?: string;
  name?: string;
  role?: string;
  date?: string;
  shift?: string;
  startTime?: string;
  endTime?: string;
  loginTime?: string;
  logoutTime?: string;
  totalHours?: number;
  patientsScanned?: number;
  breakMinutes?: number;
  averageScanMinutes?: number;
}

export interface DiscussionRequest {
  id: string;
  type: string;
  fromDoctorId: string;
  fromDoctorName: string;
  fromRoomId: string;
  fromRoomName: string;
  toDoctorId: string;
  toDoctorName: string;
  patientId: number;
  tokenNumber: string;
  patientName: string;
  protocol: string;
  notes: string;
  status: 'pending' | 'accepted' | 'reassignment_required' | 'reassigned' | 'in_consultation' | 'completed' | 'rejected';
  createdAt: string;
  timestampStr?: string;
  reassignmentDetails?: any;
}
