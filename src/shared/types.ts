export type Language = 'en' | 'hi';
export type Role = 'owner' | 'driver';

export interface AuthUser {
  id: string;
  name: string;
  role: Role;
  hasBiometric: boolean;
  vehicleId?: string;
}

export interface AuthStatusUser {
  id: string;
  name: string;
  role: Role;
  hasBiometric: boolean;
}

export interface AuthStatusResponse {
  passcodeEnabled: boolean;
  biometricSupported: boolean;
  users: AuthStatusUser[];
  demoPasscode: string;
}

export type VehicleStatus = 'moving' | 'idle' | 'maintenance';

export interface Vehicle {
  id: string;
  number: string;
  model: string;
  driverName: string;
  driverId: string;
  lat: number;
  lng: number;
  status: VehicleStatus;
  lastSeen: string;
}

export interface TripEntry {
  id: string;
  vehicleId: string;
  date: string;
  amount: number;
  fuelExpense: number;
  driverShare: number;
  ownerGrossShare: number;
  createdAt: string;
}

export interface VehicleExpense {
  id: string;
  vehicleId: string;
  category: string;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}

export type ScheduleStatus = 'pending' | 'done' | 'overdue';

export interface MaintenanceSchedule {
  id: string;
  vehicleId: string;
  titleEn: string;
  titleHi: string;
  dueDate: string;
  status: ScheduleStatus;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  titleEn: string;
  titleHi: string;
  messageEn: string;
  messageHi: string;
  createdAt: string;
  read: boolean;
}

export interface FleetStats {
  vehicleCount: number;
  todayCollection: number;
  monthOwnerNet: number;
  pendingService: number;
}

export interface FleetDashboardPayload {
  user: AuthUser;
  vehicles: Vehicle[];
  entries: TripEntry[];
  expenses: VehicleExpense[];
  schedules: MaintenanceSchedule[];
  notifications: AppNotification[];
  stats: FleetStats;
}

export type WsServerMessage =
  | { type: 'auth:ok' }
  | { type: 'vehicle:location'; payload: Vehicle }
  | { type: 'vehicle:updated'; payload: Vehicle }
  | { type: 'entry:created'; payload: TripEntry }
  | { type: 'expense:created'; payload: VehicleExpense }
  | { type: 'schedule:updated'; payload: MaintenanceSchedule }
  | { type: 'notification:new'; payload: AppNotification };
