export type OrderStatus =
  | "masuk"
  | "proses"
  | "drying_qc"
  | "siap_diambil"
  | "selesai";

export type PaymentStatus = "belum_bayar" | "dp" | "lunas";

export type PaymentMethod = "tunai" | "qris" | "transfer";

export type ShoeMaterial =
  | "Canvas"
  | "Suede"
  | "Leather"
  | "Nubuck"
  | "Mesh / Knit"
  | "Synthetic";

export interface ServiceItem {
  id: string;
  name: string;
  category: "Cleaning" | "Treatment" | "Restorasi" | "Add-on";
  price: number;
  durationHours: number;
  description: string;
  active: boolean;
}

export interface ShoeOrderItem {
  id: string;
  brand: string;
  color: string;
  size: string;
  material: ShoeMaterial;
  conditionNote: string;
  serviceId: string;
  serviceName: string;
  addOnIds: string[];
  addOnNames: string[];
  price: number;
  photoBefore?: string;
  photoAfter?: string;
}

export interface Order {
  id: string;
  invoiceNo: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  dueDate: string;
  completedAt?: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  paidAmount: number;
  discount: number;
  isExpress: boolean;
  notes: string;
  items: ShoeOrderItem[];
}

export interface ExpenseItem {
  id: string;
  date: string;
  category: "Chemical & Sabun" | "Perlengkapan" | "Operasional" | "Lainnya";
  description: string;
  amount: number;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string;
}

export type PrinterPaperWidth = "58mm" | "80mm";

export interface ShopSettings {
  shopName: string;
  tagline: string;
  address: string;
  whatsapp: string;
  receiptFooter: string;
  waTemplateReady: string;
  waTemplateReceipt: string;
  cashierName: string;
  cashierRole: string;
  printerWidth?: PrinterPaperWidth;
  printerAutoCut?: boolean;
}

export type UserRole = "owner" | "kasir" | "teknisi";

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId?: string | null;
  userName: string;
  userRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string | null;
  summary: string;
  createdAt: string;
}

export type NavSection =
  | "dashboard"
  | "pos"
  | "orders"
  | "pickup"
  | "services"
  | "customers"
  | "expenses"
  | "reports"
  | "users"
  | "settings";
