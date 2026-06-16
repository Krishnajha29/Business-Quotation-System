export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  createdAt: string;
}

export interface CompanySettingsData {
  id?: number;
  userId?: string;
  companyName: string | null;
  gstNumber: string | null;
  address: string | null;
  mobileNumber: string | null;
  email: string | null;
  website: string | null;
  bankDetails: string | null;
  upiNumber: string | null;
  companyLogo: string | null; // Base64 encoding String
  signature: string | null;   // Base64 encoding String
}

export interface CustomerData {
  id?: number;
  userId?: string;
  name: string;
  gstNumber: string | null;
  address: string | null;
  phone: string | null;
  state: string | null;
  city: string | null;
  shippingAddress: string | null;
  billingAddress: string | null;
  createdAt?: string;
}

export interface ProductData {
  id?: number;
  userId?: string;
  name: string;
  description: string | null;
  sku: string | null;
  category: string | null;
  unit: string; // 'pcs', 'box', 'meter', 'kg', etc.
  rate: string; // Stored as numeric string
  createdAt?: string;
}

export interface DocumentItemData {
  id?: number;
  documentId?: number;
  serialNumber: number;
  productName: string;
  description: string | null;
  quantity: string; // numeric string
  rate: string;     // numeric string
  discountPercent: string; // numeric string
  amount: string;   // numeric string
  isAmountOverridden?: boolean;
}

export interface DocumentData {
  id?: number;
  userId?: string;
  docType: 'QUOTATION' | 'INVOICE';
  number: string;
  date: string; // YYYY-MM-DD
  salesPerson: string | null;
  status: 'DRAFT' | 'SAVED' | 'CONVERTED';
  
  // Customer info snapshot
  customerName: string;
  customerGst: string | null;
  customerAddress?: string | null;
  customerPhone: string | null;
  customerState: string | null;
  customerCity: string | null;
  shippingAddress: string | null;
  billingAddress: string | null;

  // Financial totals
  subTotal: string;
  taxInclusive: boolean;
  taxAmount: string;
  rounding: string;
  grandTotal: string;
  amountInWords: string | null;
  createdAt?: string;

  // Embedded line items (usually returned for GET by ID and creation)
  items?: DocumentItemData[];
}
