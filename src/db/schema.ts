import { pgTable, serial, text, timestamp, integer, boolean, numeric } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// 1. Users Table (uses Firebase Auth uid as unique key)
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(), // Firebase Auth UID
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 2. Company Settings Table
export const companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.uid, { onDelete: "cascade" }).unique(),
  companyName: text("company_name"),
  gstNumber: text("gst_number"),
  address: text("address"),
  mobileNumber: text("mobile_number"),
  email: text("email"),
  website: text("website"),
  bankDetails: text("bank_details"), // format structured JSON or plain text
  upiNumber: text("upi_number"),
  companyLogo: text("company_logo"), // base64 or URL
  signature: text("signature"), // base64 or URL
  createdAt: timestamp("created_at").defaultNow(),
});

// 3. Customers Table
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  name: text("name").notNull(),
  gstNumber: text("gst_number"),
  address: text("address"),
  phone: text("phone"),
  state: text("state"),
  city: text("city"),
  shippingAddress: text("shipping_address"),
  billingAddress: text("billing_address"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 4. Products Table
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  sku: text("sku"),
  category: text("category"),
  unit: text("unit").default("pcs"), // pcs, box, meter, kg, etc.
  rate: numeric("rate").default("0"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 5. Documents Table (handles both QUOTATION and INVOICE)
export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.uid, { onDelete: "cascade" }),
  docType: text("doc_type").notNull(), // 'QUOTATION' or 'INVOICE'
  number: text("number").notNull(), // Unique-ish string like Q-1001, I-1002
  date: text("date").notNull(), // YYYY-MM-DD
  salesPerson: text("sales_person"),
  status: text("status").notNull().default("DRAFT"), // 'DRAFT', 'SAVED', 'CONVERTED'
  
  // Stored customer snapshot at the time of creation
  customerName: text("customer_name").notNull(),
  customerGst: text("customer_gst"),
  customerAddress: text("customer_address"),
  customerPhone: text("customer_phone"),
  customerState: text("customer_state"),
  customerCity: text("customer_city"),
  shippingAddress: text("shipping_address"),
  billingAddress: text("billing_address"),

  // Financials
  subTotal: numeric("sub_total").notNull().default("0"),
  taxInclusive: boolean("tax_inclusive").default(true),
  taxAmount: numeric("tax_amount").notNull().default("0"),
  rounding: numeric("rounding").notNull().default("0"),
  grandTotal: numeric("grand_total").notNull().default("0"),
  amountInWords: text("amount_in_words"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// 6. Document Items Table
export const documentItems = pgTable("document_items", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  serialNumber: integer("serial_number").notNull(),
  productName: text("product_name").notNull(),
  description: text("description"),
  quantity: numeric("quantity").notNull().default("1"),
  rate: numeric("rate").notNull().default("0"),
  discountPercent: numeric("discount_percent").notNull().default("0"),
  amount: numeric("amount").notNull().default("0"),
  isAmountOverridden: boolean("is_amount_overridden").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// --- Relations ---
export const usersRelations = relations(users, ({ one, many }) => ({
  companySettings: one(companySettings, {
    fields: [users.uid],
    references: [companySettings.userId],
  }),
  customers: many(customers),
  products: many(products),
  documents: many(documents),
}));

export const companySettingsRelations = relations(companySettings, ({ one }) => ({
  user: one(users, {
    fields: [companySettings.userId],
    references: [users.uid],
  }),
}));

export const customersRelations = relations(customers, ({ one }) => ({
  user: one(users, {
    fields: [customers.userId],
    references: [users.uid],
  }),
}));

export const productsRelations = relations(products, ({ one }) => ({
  user: one(users, {
    fields: [products.userId],
    references: [users.uid],
  }),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  user: one(users, {
    fields: [documents.userId],
    references: [users.uid],
  }),
  items: many(documentItems),
}));

export const documentItemsRelations = relations(documentItems, ({ one }) => ({
  document: one(documents, {
    fields: [documentItems.documentId],
    references: [documents.id],
  }),
}));

// 7. Activity Logs Table
export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  userEmail: text("user_email").notNull(),
  actionType: text("action_type").notNull(), // 'LOGIN', 'LOGOUT', 'CREATE_QUOTATION', 'CREATE_INVOICE', 'EDIT_PRODUCT', 'DELETE_PRODUCT', etc.
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

