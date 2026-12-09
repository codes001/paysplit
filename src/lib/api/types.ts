/**
 * API types. Request shapes come from the OpenAPI spec. Response shapes are
 * PROVISIONAL — the spec defines almost none — and must be confirmed against
 * the live sandbox. Keep all of them here so corrections happen in one place.
 */

export type Paginated<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
};

export type CountryCode = "NG" | "GH" | "KE" | "ZA" | "GB" | "US";
export type IdentityMethod = "bvn" | "nin";
export type DocumentType = "passport" | "drivers_license";
export type AccentColor = "green" | "orange" | "purple" | "blue" | "red" | "yellow" | "teal" | "pink";
export type DestinationType = "wallet" | "beneficiary";
export type AllocationMethod = "fixed" | "percentage";
export type ActiveStatus = "active" | "paused";
export type TxnStatus = "pending" | "success" | "failed" | "reversed";
export type TxnType = "wallet" | "beneficiary" | "salary";
export type SalaryAccountStatus = "not_issued" | "pending" | "active" | "failed" | "closed";

export type Onboarding = {
  emailVerified?: boolean;
  profileComplete?: boolean;
  kycStatus?: string;
  setupComplete?: boolean;
  nextStep?: string;
  [k: string]: unknown;
};

export type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  countryCode?: CountryCode | null;
  profileImageUrl?: string | null;
  tier?: number | string;
  accountId?: string;
  createdAt?: string;
};

export type AuthResult = { user: User; onboarding: Onboarding };

export type KycCountry = {
  code: CountryCode;
  name: string;
  dialCode: string;
  currency: string;
  /** Confirmed against the live API */
  region: "nigeria" | "international";
  methods: (IdentityMethod | DocumentType)[];
};

export type KycStepStatus = "not_started" | "in_progress" | "pending" | "pending_review" | "approved" | "rejected" | "action_required" | "failed";

export type KycStatus = {
  status: string;
  currentStep: "profile" | "identity" | "liveness" | "complete" | string;
  steps?: Record<string, { status: KycStepStatus | string; attemptsRemaining?: number }>;
  attemptsRemaining?: number;
  [k: string]: unknown;
};

export type SalaryAccount = {
  status: SalaryAccountStatus;
  accountNumber: string | null;
  accountName: string | null;
  bankName: string | null;
  balance?: number;
  needsIdentity?: boolean;
};

export type Income = {
  employerName: string;
  monthlyAmount: number;
  paydayDay: number;
};

export type SetupProgress = {
  setupChecklist: { key: string; label?: string; done: boolean }[] | Record<string, boolean>;
  progress: { percent: number };
};

export type Category = { id: string; name: string; slug: string };

export type Wallet = {
  id: string;
  name: string;
  categoryId: string;
  category?: Category;
  accentColor: AccentColor;
  balance: number;
  targetAmount: number | null;
  goalProgress?: number | null;
  totalAllocated?: number;
  totalMovedBack?: number;
  rule?: SplitRule | null;
  createdAt: string;
};

export type Bank = { code: string; name: string };

export type Beneficiary = {
  id: string;
  accountName: string;
  accountNumber: string;
  bankCode: string;
  bankName: string;
  categoryId: string;
  category?: Category;
  narration?: string | null;
  status: ActiveStatus;
  totalAllocated?: number;
  rule?: SplitRule | null;
  createdAt: string;
};

export type SplitRule = {
  id: string;
  name: string;
  priority: number;
  destinationType: DestinationType;
  walletId?: string | null;
  beneficiaryId?: string | null;
  destinationName?: string;
  method: AllocationMethod;
  /** kobo for fixed, percent (e.g. 12.5) for percentage */
  value: number;
  status: ActiveStatus;
  allocatedThisMonth?: number;
  createdAt: string;
  updatedAt?: string;
};

export type SplitRuleSummary = {
  monthlyBaseline: number;
  totalAllocated: number;
  remainder: number;
};

export type SkippedRule = { ruleId: string; ruleName?: string; reason: string; requested?: number; available?: number };

export type SplitRun = {
  id: string;
  reference?: string;
  trigger?: "automatic" | "manual" | string;
  status: string;
  salaryAmount?: number;
  totalAllocated?: number;
  remainder?: number;
  transactions?: Transaction[];
  skipped?: SkippedRule[];
  createdAt: string;
};

export type Transaction = {
  id: string;
  reference: string;
  type: TxnType | string;
  description?: string;
  category?: string | Category;
  source?: string;
  destination?: string;
  amount: number;
  signedAmount: number;
  status: TxnStatus;
  providerReference?: string | null;
  fee?: number;
  splitRunId?: string | null;
  ruleId?: string | null;
  failureReason?: string | null;
  createdAt: string;
  receipt?: Record<string, unknown>;
};

export type DashboardSummary = {
  salaryAccount?: Partial<SalaryAccount>;
  balance: number;
  totalAllocated: number;
  walletTotal: number;
  activeWallets?: number;
  activeRules?: number;
  nextSplitRun?: { date: string; status?: string } | string | null;
  onboarding?: Onboarding;
  [k: string]: unknown;
};

export type CashFlowBucket = { period: string; inflow: number; wallets: number; beneficiaries: number };

export type Notification = {
  id: string;
  title: string;
  body?: string;
  message?: string;
  type?: string;
  read: boolean;
  createdAt: string;
};

export type NotificationChannelPrefs = {
  salaryReceived: boolean;
  splitCompleted: boolean;
  transferUpdates: boolean;
  accountUpdates: boolean;
};
export type NotificationPrefs = { push: NotificationChannelPrefs; sms: NotificationChannelPrefs; email: NotificationChannelPrefs };
