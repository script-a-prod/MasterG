export type Role = 'master' | 'admin' | 'chief_engineer';

export interface BankDetails {
  bankName: string;
  checkingAccount: string;
  correspondentAccount: string;
  bik: string;
}

export interface DocumentDetails {
  passportNumber: string;
  passportIssueCode: string;
  passportIssuedBy: string;
  registrationAddress: string;
  inn: string;
  bankDetails: BankDetails;
}

export interface User {
  id: string;
  name: string;
  role: Role;
  password?: string;
  position?: string;
  phone?: string;
  primaryWorkplaceId?: string;
  isActive: boolean;
  documentDetails?: DocumentDetails;
}

export interface Project {
  id: string;
  name: string;
  number: string;
  deadline: string; // ISO date
  points: number;
  price: number;
  assignedUserIds: string[];
  status: 'planning' | 'in_progress' | 'in_qc' | 'accepted' | 'rework' | 'completed' | 'cancelled';
  createdBy?: string;
  createdAt?: string;
  assignedAt?: Record<string, string>; // userId -> iso date assigned
  startedAt?: Record<string, string>; // userId -> iso date started
  assignedBy?: string; // admin/chief name who assigned
  assignmentConditions?: string; // additional conditions for assignments
}

export interface WeeklyPlan {
  id: string;
  userId: string;
  startDate: string; // ISO date corresponding to Monday
  isLocked: boolean;
  lockedAt?: string;
  status?: 'draft' | 'pending' | 'approved' | 'rejected';
  days: PlanDay[];
}

export interface PlanDay {
  date: string; // ISO date
  isWorkingDay: boolean;
  startTime?: string; // "HH:mm"
  endTime?: string; // "HH:mm"
  workplaceId?: string;
  hasApprovedChange?: boolean;
}

export interface ActualDevice {
  name: string;
  number?: string;
  quantity?: number;
}

export interface ActualTime {
  id: string;
  userId: string;
  date: string;
  arrivalTime: string; // "HH:mm"
  departureTime: string; // "HH:mm"
  deviceName?: string;
  deviceNumber?: string;
  quantity?: number;
  qcStatus?: 'passed' | 'failed' | 'checking'; // Make optional to remove requirement
  devices?: ActualDevice[];
  notes?: string;
}

export interface ChangeRequest {
  id: string;
  userId: string;
  date: string;
  type: 'full_day_off' | 'change_start' | 'change_end' | 'change_workplace' | 'other';
  currentValue?: string;
  proposedValue?: string;
  reason: string;
  additionalNotes?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminComment?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface Workplace {
  id: string;
  name: string;
  description?: string;
  capacity: number;
  status: 'active' | 'inactive';
  location?: string;
}
