export interface BillingConfigItem {
  currency: string;
  defaultRateMode: "fixed" | "per_sqft" | "per_property_type";
  baseMaintenanceAmount: number;
  ratePerSqft: number;
  propertyTypeRates: Record<string, number>;
  waterCharge: number;
  electricityCharge: number;
  parkingCharge: number;
  otherCharges: Array<{ label: string; amount: number }>;
  dueDay: number;
  lateFeeType: "fixed" | "percent";
  lateFeeValue: number;
  graceDays: number;
}

export interface MaintenanceBillItem {
  id: string;
  propertyId: string;
  propertyNumber: string;
  billNumber: string;
  billingMonth: string;
  currency: string;
  totalAmount: number;
  adjustmentAmount: number;
  paidAmount: number;
  balanceDue: number;
  lateFeeAmount: number;
  dueDate: string;
  status: string;
}

export interface BillPaymentItem {
  id: string;
  billId: string;
  receiptNumber: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  referenceNumber: string | null;
  verificationStatus: string;
  paidAt: string;
}

export interface FinancialTransactionItem {
  id: string;
  entryType: "income" | "expense" | "vendor_payment";
  category: string;
  title: string;
  vendorName: string | null;
  amount: number;
  currency: string;
  transactionDate: string;
  approvalStatus: "pending" | "approved" | "rejected";
  referenceNumber: string | null;
}

export interface FinanceOverviewData {
  canManage: boolean;
  canViewCommunitySummary: boolean;
  currency: string;
  config: BillingConfigItem | null;
  summary: {
    totalBilled: number;
    totalCollected: number;
    outstandingAmount: number;
    monthlyExpenses: number;
  };
  bills: MaintenanceBillItem[];
  payments: BillPaymentItem[];
  transactions: FinancialTransactionItem[];
  budgets: Array<{ id: string; fiscalYear: string; category: string; allocatedAmount: number }>;
}

export interface ComplaintItem {
  id: string;
  propertyId: string | null;
  complaintNumber: string;
  category: string;
  priority: string;
  title: string;
  description: string;
  assignedToStaffId: string | null;
  status: string;
  resolutionDetails: string | null;
  residentRating: number | null;
  residentFeedback: string | null;
  allowReopen: boolean;
  createdAt: string;
}

export interface ComplaintUpdateItem {
  id: string;
  complaintId: string;
  visibility: "resident_visible" | "internal_only";
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string;
}

export interface VisitorItem {
  id: string;
  propertyId: string | null;
  visitorType: string;
  visitorName: string;
  visitorPhone: string | null;
  purpose: string;
  vehicleNumber: string | null;
  approvalStatus: string;
  status: string;
  createdAt: string;
}

export interface GuestPassItem {
  id: string;
  propertyId: string;
  guestName: string;
  passMode: string;
  maxUses: number;
  useCount: number;
  status: string;
  expiresAt: string;
}

export interface DeliveryItem {
  id: string;
  propertyId: string | null;
  deliveryType: string;
  vendorName: string;
  trackingRef: string | null;
  status: string;
  checkedInAt: string;
}

export interface DomesticHelpItem {
  id: string;
  fullName: string;
  phone: string | null;
  serviceCategory: string;
  verificationStatus: string;
}

export interface SecurityIncidentItem {
  id: string;
  title: string;
  severity: string;
  description: string;
  status: string;
  createdAt: string;
}

export interface StaffProfileItem {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  designation: string;
  department: string;
  employmentStatus: string;
  shiftSchedule: string | null;
}

export interface StaffTaskItem {
  id: string;
  staffId: string;
  title: string;
  status: string;
  createdAt: string;
}

export interface StaffSalaryItem {
  id: string;
  staffId: string;
  payPeriod: string;
  baseSalary: number;
  allowances: number;
  deductions: number;
  netPay: number;
  currency: string;
  paymentStatus: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
}

export interface PollItem {
  id: string;
  title: string;
  description: string | null;
  options: Array<{ id: string; label: string; votes: number }>;
  closesAt: string;
  status: string;
  userVotedOptionId: string | null;
  totalVotes: number;
}

export interface MeetingItem {
  id: string;
  title: string;
  meetingType: string;
  scheduledAt: string;
  location: string;
  agenda: string;
  minutes: string | null;
  status: string;
}
