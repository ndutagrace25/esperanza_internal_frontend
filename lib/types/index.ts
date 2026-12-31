// Employee types
export type Role = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type Employee = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  position: string | null;
  department: string | null;
  phone: string | null;
  roleId: string | null;
  role: Role | null;
  hireDate: string;
  createdAt: string;
  updatedAt: string;
};

export type EmployeeWithoutPassword = Omit<
  Employee,
  "password" | "tempPassword"
>;

// Auth types
export type LoginCredentials = {
  email: string;
  password: string;
};

export type AuthResponse = {
  employee: EmployeeWithoutPassword;
  token: string;
};

export type RequestPasswordResetData = {
  email: string;
};

export type ResetPasswordData = {
  email: string;
  tempPassword: string;
  newPassword: string;
};

// Pagination types
export type PaginationOptions = {
  page?: number;
  limit?: number;
  /** Server-side search: sale number, client, product name/SKU */
  search?: string;
};

export type PaginatedResponse<T> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

// Client types
export type CommissionType = "FIXED" | "PERCENTAGE";

// A person credited with sales commission — staff (linked to an Employee) or external
export type SalesPerson = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  employeeId: string | null;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
};

export type Client = {
  id: string;
  companyName: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  alternatePhone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  website: string | null;
  taxId: string | null;
  backendBaseUrl: string | null;
  apiUserName: string | null;
  apiPassword: string | null;
  reminderSms: boolean;
  status: string;
  notes: string | null;
  broughtInById: string | null;
  broughtInBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  assignedToId: string | null;
  assignedTo: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdAt: string;
  updatedAt: string;
};

// Client Integration types (dynamic label/value per client)
export type ClientIntegration = {
  id: string;
  clientId: string;
  client?: {
    id: string;
    companyName: string;
    contactPerson: string | null;
    email: string | null;
  };
  label: string;
  value: string;
  createdAt: string;
  updatedAt: string;
};

export type ClientSubscriptionStatus =
  | "active"
  | "expired"
  | "suspended"
  | "cancelled";

export type ClientSubscription = {
  id: string;
  clientId: string;
  client: {
    id: string;
    companyName: string;
    contactPerson: string | null;
    email: string | null;
  };
  code: string;
  apiBaseUrl: string;
  mpesaBaseUrl: string | null;
  expiryDate: string;
  status: ClientSubscriptionStatus;
  createdAt: string;
  updatedAt: string;
  // Ventura licensing
  installationId?: string | null;
  activationKey?: string | null;
  licenseIssuedAt?: string | null;
  lastCheckInAt?: string | null;
  lastCheckInIp?: string | null;
  lastCheckInVersion?: string | null;
  conflictInstallationId?: string | null;
  conflictAt?: string | null;
  expiryAdjustedFrom?: string | null;
  expiryAdjustedAt?: string | null;
  previousInstallationId?: string | null;
  reboundAt?: string | null;
};

// Product Category types
export type ProductCategory = {
  id: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

// Product types
export type Product = {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  barcode: string | null;
  categoryId: string | null;
  category: ProductCategory | null;
  stockQuantity: number | null;
  minStockLevel: number | null;
  unit: string | null;
  status: string;
  imageUrl: string | null;
  supplier: string | null;
  supplierContact: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

// Job Card types
export type JobTask = {
  id: string;
  jobCardId: string;
  moduleName: string | null;
  taskType: string | null;
  description: string;
  startTime: string | null;
  endTime: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JobExpense = {
  id: string;
  jobCardId: string;
  category: string;
  description: string | null;
  amount: string; // Decimal as string
  hasReceipt: boolean;
  receiptUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JobCardApproval = {
  id: string;
  jobCardId: string;
  role: string;
  approverName: string | null;
  approverTitle: string | null;
  comment: string | null;
  signedAt: string | null;
  signatureType: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JobCard = {
  id: string;
  jobNumber: string;
  visitDate: string;
  clientId: string;
  client: {
    id: string;
    companyName: string;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
  };
  location: string | null;
  contactPerson: string | null;
  purpose: string | null;
  estimatedDuration: number | null;
  estimatedCost: string | null; // Decimal as string
  startTime: string | null;
  endTime: string | null;
  workSummary: string | null;
  findings: string | null;
  recommendations: string | null;
  status: string;
  completedAt: string | null;
  cancelledAt: string | null;
  supportStaffId: string | null;
  supportStaff: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  tasks: JobTask[];
  expenses: JobExpense[];
  approvals: JobCardApproval[];
  /** Aggregate payment status of this job card's linked formal expense claims */
  expensePaymentStatus: "NONE" | "UNPAID" | "PARTIALLY_PAID" | "PAID";
  /** Aggregate approval status of this job card's linked formal expense claims */
  expenseApprovalStatus: "NONE" | "PENDING" | "APPROVED";
  /** True once any linked expense has passed approval; staff can no longer edit */
  staffEditLocked: boolean;
  createdAt: string;
  updatedAt: string;
};

// Sale types
export type SaleItem = {
  id: string;
  saleId: string;
  productId: string;
  product: {
    id: string;
    name: string;
    description: string | null;
    sku: string | null;
    barcode: string | null;
  };
  quantity: number;
  unitPrice: string; // Decimal as string
  totalPrice: string; // Decimal as string
  createdAt: string;
  updatedAt: string;
};

export type SaleInstallment = {
  id: string;
  saleId: string;
  amount: string;
  dueDate: string | null;
  paidAt: string;
  status: "PENDING" | "PAID";
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Sale = {
  id: string;
  saleNumber: string;
  clientId: string;
  client: {
    id: string;
    companyName: string;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
  };
  saleDate: string;
  status: string;
  totalAmount: string; // Decimal as string
  agreedMonthlyInstallmentAmount?: string | null;
  paidAmount?: string;
  completedAt?: string | null;
  notes: string | null;
  requestedPaymentDateExtension?: boolean;
  paymentExtensionDueDate?: string | null;
  commissionSalesPersonId: string | null;
  commissionSalesPerson: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    status: string;
  } | null;
  commissionType: CommissionType | null;
  commissionRate: string | null; // Decimal as string
  commissionAmount: string; // Decimal as string
  commissionPaidAmount: string; // Decimal as string
  items: SaleItem[];
  installments?: SaleInstallment[];
  /** The quotation it came from, with its current signed copy (list only) */
  quotation?: {
    quotationNumber: string;
    signedDocuments: { id: string }[];
  } | null;
  createdAt: string;
  updatedAt: string;
};

export type SaleCommissionPayment = {
  id: string;
  saleId: string;
  amount: string; // Decimal as string
  paymentDate: string;
  paymentMethod: PaymentMethod | null;
  referenceNumber: string | null;
  notes: string | null;
  recordedById: string | null;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdAt: string;
};

export type SaleAmountHistoryEntry = {
  id: string;
  saleId: string;
  oldAmount: string; // Decimal as string
  newAmount: string; // Decimal as string
  changedById: string | null;
  changedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdAt: string;
};

export type CommissionSummaryRow = {
  salesPerson: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    status: string;
  };
  saleCount: number;
  totalCommission: string;
  totalPaid: string;
  totalOutstanding: string;
};

export type CommissionSummary = {
  bySalesPerson: CommissionSummaryRow[];
  totals: {
    saleCount: number;
    totalCommission: string;
    totalPaid: string;
    totalOutstanding: string;
  };
};

export type UnpaidSalesTotals = {
  /** Non-cancelled sales with money still owed */
  saleCount: number;
  /** Payments on those sales plus all payments recorded on cancelled sales */
  totalPaid: string;
  /** Balance owed only on non-cancelled sales */
  totalOutstanding: string;
  /** Collected so far plus total still owed (same figures as shown above) */
  totalSalesAmount: string;
};

// Expense Category types
export type ExpenseCategory = {
  id: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

// Expense types
export type ExpenseStatus =
  | "DRAFT"
  | "PENDING"
  | "APPROVED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "REJECTED"
  | "CANCELLED";

export type PaymentMethod =
  | "CASH"
  | "BANK_TRANSFER"
  | "MPESA"
  | "CHEQUE"
  | "CREDIT_CARD"
  | "DEBIT_CARD"
  | "OTHER";

export type Expense = {
  id: string;
  expenseNumber: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
  };
  description: string;
  amount: string; // Decimal as string
  amountPaid: string; // Decimal as string
  expenseDate: string;
  vendor: string | null;
  referenceNumber: string | null;
  paymentMethod: PaymentMethod | null;
  status: ExpenseStatus;
  hasReceipt: boolean;
  receiptUrl: string | null;
  notes: string | null;
  jobCardId: string | null;
  jobCard: {
    id: string;
    jobNumber: string;
    visitDate: string;
    client: {
      id: string;
      companyName: string;
    };
  } | null;
  jobExpenseId: string | null;
  submittedById: string | null;
  submittedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  approvedById: string | null;
  approvedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExpensePayment = {
  id: string;
  expenseId: string;
  amount: string; // Decimal as string
  paymentDate: string;
  paymentMethod: PaymentMethod | null;
  referenceNumber: string | null;
  notes: string | null;
  recordedById: string | null;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdAt: string;
};

export type UnpaidExpenseSummaryEmployee = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export type UnpaidExpenseSummaryStatusRow = {
  status: ExpenseStatus;
  expenseCount: number;
  totalAmount: string;
};

export type UnpaidExpenseSummaryByEmployeeRow = {
  employee: UnpaidExpenseSummaryEmployee | null;
  byStatus: UnpaidExpenseSummaryStatusRow[];
  totals: {
    expenseCount: number;
    totalAmount: string;
  };
};

export type UnpaidExpenseSummary = {
  byEmployee: UnpaidExpenseSummaryByEmployeeRow[];
  totals: {
    expenseCount: number;
    totalAmount: string;
  };
};

/** Current user's unpaid expense claims (draft / pending / approved). */
export type MyUnpaidExpenseSummary = {
  byStatus: UnpaidExpenseSummaryStatusRow[];
  totals: {
    expenseCount: number;
    totalAmount: string;
  };
};

// API Error types
// Cheque leaf types
/** UNUSED = skipped in the cheque book and still blank */
export type ChequeLeafStatus = "ISSUED" | "CANCELLED" | "UNUSED";

export type ChequeLeaf = {
  id: string;
  chequeNumber: number;
  /** null while the leaf is unused */
  payee: string | null;
  amount: string;
  description: string | null;
  chequeDate: string;
  status: ChequeLeafStatus;
  cancelledReason: string | null;
  cancelledAt: string | null;
  recordedById: string | null;
  recordedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  createdAt: string;
  updatedAt: string;
};

// Potential clients (leads), quotations and invoices
export type PotentialClientStatus = "ACTIVE" | "CONVERTED" | "ARCHIVED";

export type PotentialClient = {
  id: string;
  companyName: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  taxId: string | null;
  notes: string | null;
  status: PotentialClientStatus;
  convertedClientId: string | null;
  convertedClient: { id: string; companyName: string } | null;
  convertedAt: string | null;
  _count: { quotations: number };
  createdAt: string;
  updatedAt: string;
};

export type QuotationStatus = "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED";

/** List filters for signed copies; UNSIGNED = accepted or issued, but no copy yet */
export type SignedFilter = "SIGNED" | "UNSIGNED";

export type SignedDocument = {
  id: string;
  createdAt: string;
  /** Set when replaced, or when the quotation was edited after signing */
  supersededAt: string | null;
};

type QuotationRecipient = {
  id: string;
  companyName: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
};

export type QuotationItem = {
  id: string;
  productId: string;
  product: { id: string; name: string; unit: string | null };
  description: string | null;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
};

export type Quotation = {
  id: string;
  quotationNumber: string;
  potentialClientId: string | null;
  potentialClient:
    | (QuotationRecipient & { status: PotentialClientStatus })
    | null;
  /** Set for existing clients, and once the potential client is converted */
  clientId: string | null;
  client: QuotationRecipient | null;
  status: QuotationStatus;
  quotationDate: string;
  validUntil: string | null;
  description: string | null;
  terms: string | null;
  totalAmount: string;
  /** Set once converted to a sale; the quotation is then read-only */
  saleId: string | null;
  sale: {
    id: string;
    saleNumber: string;
    status: string;
    invoices: { id: string; invoiceNumber: string }[];
  } | null;
  items: QuotationItem[];
  /** Newest first */
  signedDocuments: SignedDocument[];
  createdAt: string;
  updatedAt: string;
};

/** DUE = within 14 days; EXPIRED = the renewal date has passed */
export type ClientDomainStatus = "DUE" | "EXPIRED";

export type ClientDomain = {
  id: string;
  clientId: string;
  client: { id: string; companyName: string };
  domainName: string;
  renewalDate: string;
  /** Negative once the renewal date has passed */
  daysLeft: number;
  /** Last renewal SMS sent to the client for this renewal date */
  lastClientSmsAt: string | null;
  lastClientSmsAmount: string | null;
};

export type ClientDomainSmsDraft = {
  mobile: string;
  message: string;
  /** Text in the message to replace with the amount */
  amountPlaceholder: string;
};

/** Each address field may hold several, separated by commas */
export type ClientEmail = {
  to: string;
  cc: string;
  bcc: string;
  message: string;
};

export type ClientEmailResult = {
  /** Addresses the mail server refused; everyone else was sent it */
  rejected: string[];
};

export type InvoiceStatus = "ISSUED" | "VOID";

export type Invoice = {
  id: string;
  invoiceNumber: string;
  saleId: string;
  sale: {
    id: string;
    saleNumber: string;
    status: string;
    totalAmount: string;
    paidAmount: string;
    quotation: { id: string; quotationNumber: string } | null;
  };
  status: InvoiceStatus;
  invoiceDate: string;
  dueDate: string | null;
  billToName: string;
  billToContact: string | null;
  billToEmail: string | null;
  totalAmount: string;
  voidReason: string | null;
  /** Newest first */
  signedDocuments: SignedDocument[];
  createdAt: string;
  updatedAt: string;
};

export type ApiError = {
  error: string;
  requiresPasswordReset?: boolean;
  requiresNewTempPassword?: boolean;
};
