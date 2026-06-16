import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth.ts';
import { db } from '../db/index.ts';
import { users, companySettings, customers, products, documents, documentItems, activityLogs } from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { seedSampleProductsForUser } from '../db/seed.ts';
import { eq, and, or, like, desc, sql } from 'drizzle-orm';
import { CompanySettingsData, CustomerData, ProductData, DocumentData, DocumentItemData } from '../types.ts';

const router = Router();

// -----------------------------------------------------
// HELPERS FOR IDENTITY, PERMISSIONS, AND ACTIVITY LOGS
// -----------------------------------------------------
export function isOwner(email: string | undefined): boolean {
  // Temporary bypass: allow all logged-in terminals full administrative rights (add/edit/delete/rates/imports)
  return true;
}

export async function logActivity(email: string, actionType: string, description: string) {
  try {
    await db.insert(activityLogs).values({
      userEmail: email,
      actionType,
      description,
    });
  } catch (err) {
    console.error('Failed to log activity:', err);
  }
}

// -----------------------------------------------------
// 1. AUTHENTICATED USER SYNC AND DUMMY DATA SEEDING
// -----------------------------------------------------
router.post('/auth/sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userUid = req.user!.uid;
    const email = req.user!.email || `${userUid}@aistudio.com`;

    // 1. Sync user profile
    const dbUser = await getOrCreateUser(userUid, email);

    // 2. See if we need to seed the hardware catalogue
    await seedSampleProductsForUser(userUid);

    // Record login email activity
    await logActivity(email, 'LOGIN', `Logged in to Hardwares terminal`);

    // 3. Make sure at least one global company settings entry exists
    const existingSettings = await db.select()
      .from(companySettings)
      .limit(1);

    if (existingSettings.length === 0) {
      await db.insert(companySettings).values({
        userId: userUid,
        companyName: 'Hira Hardware & Sanitary Store',
        gstNumber: '',
        address: '',
        mobileNumber: '',
        email: email,
        website: '',
        bankDetails: 'Bank: State Bank of India\nA/C No: 123456789012\nIFSC: SBIN0001234',
        upiNumber: '',
        companyLogo: null,
         signature: null
      });
    }

    res.json({ success: true, user: dbUser });
  } catch (error: any) {
    console.error('Error syncing user info:', error);
    res.status(500).json({ error: 'Failed to sync user session', details: error.message });
  }
});

// Logout endpoint to track active logout operations
router.post('/auth/logout', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const email = req.user!.email || `${req.user!.uid}@aistudio.com`;
    await logActivity(email, 'LOGOUT', `Logged out from Hardwares terminal`);
    res.json({ success: true });
  } catch (error: any) {
    console.error('Failed to record logout:', error);
    res.status(500).json({ error: 'Failed to record session termination log' });
  }
});

// -----------------------------------------------------
// 2. COMPANY CONFIGURATION SETTINGS
// -----------------------------------------------------
router.get('/company-settings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    // Get the first settings record globally to share across all users
    const result = await db.select()
      .from(companySettings)
      .limit(1);
    
    if (result.length === 0) {
      return res.status(404).json({ error: 'Company settings not found' });
    }
    res.json(result[0]);
  } catch (error: any) {
    console.error('Failed to get company settings:', error);
    res.status(500).json({ error: 'Database query failed.', details: error.message });
  }
});

router.put('/company-settings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.uid;
    const body: CompanySettingsData = req.body;

    const existing = await db.select().from(companySettings).limit(1);

    let result;
    if (existing.length > 0) {
      result = await db.update(companySettings)
        .set({
          companyName: body.companyName || '',
          gstNumber: body.gstNumber || '',
          address: body.address || '',
          mobileNumber: body.mobileNumber || '',
          email: body.email || '',
          website: body.website || '',
          bankDetails: body.bankDetails || '',
          upiNumber: body.upiNumber || '',
          companyLogo: body.companyLogo,
          signature: body.signature
        })
        .where(eq(companySettings.id, existing[0].id))
        .returning();
    } else {
      result = await db.insert(companySettings)
        .values({
          userId,
          companyName: body.companyName || '',
          gstNumber: body.gstNumber || '',
          address: body.address || '',
          mobileNumber: body.mobileNumber || '',
          email: body.email || '',
          website: body.website || '',
          bankDetails: body.bankDetails || '',
          upiNumber: body.upiNumber || '',
          companyLogo: body.companyLogo,
          signature: body.signature
        })
        .returning();
    }

    res.json(result[0]);
  } catch (error: any) {
    console.error('Failed to update company settings:', error);
    res.status(500).json({ error: 'Database update failed.', details: error.message });
  }
});

// -----------------------------------------------------
// 3. CUSTOMER MANAGEMENT
// -----------------------------------------------------
router.get('/customers', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const list = await db.select()
      .from(customers)
      .orderBy(desc(customers.createdAt));
    res.json(list);
  } catch (error: any) {
    console.error('Failed to fetch customers:', error);
    res.status(500).json({ error: 'Failed to retrieve customers', details: error.message });
  }
});

router.post('/customers', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.uid;
    const body: CustomerData = req.body;

    const result = await db.insert(customers)
      .values({
        userId,
        name: body.name,
        gstNumber: body.gstNumber || '',
        address: body.address || '',
        phone: body.phone || '',
        state: body.state || '',
        city: body.city || '',
        shippingAddress: body.shippingAddress || '',
        billingAddress: body.billingAddress || ''
      })
      .returning();

    res.json(result[0]);
  } catch (error: any) {
    console.error('Failed to create customer:', error);
    res.status(500).json({ error: 'Database insertion failed', details: error.message });
  }
});

router.put('/customers/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const body: CustomerData = req.body;

    const result = await db.update(customers)
      .set({
        name: body.name,
        gstNumber: body.gstNumber || '',
        address: body.address || '',
        phone: body.phone || '',
        state: body.state || '',
        city: body.city || '',
        shippingAddress: body.shippingAddress || '',
        billingAddress: body.billingAddress || ''
      })
      .where(eq(customers.id, id))
      .returning();

    if (result.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(result[0]);
  } catch (error: any) {
    console.error('Failed to update customer:', error);
    res.status(500).json({ error: 'Failed to update customer record', details: error.message });
  }
});

router.delete('/customers/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);

    const result = await db.delete(customers)
      .where(eq(customers.id, id))
      .returning();

    if (result.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json({ success: true, message: 'Customer deleted successfully' });
  } catch (error: any) {
    console.error('Failed to delete customer:', error);
    res.status(500).json({ error: 'Failed to delete customer record', details: error.message });
  }
});

// -----------------------------------------------------
// 4. PRODUCT ENGINE & MANAGEMENT
// -----------------------------------------------------
// Fetch with infinite scroll/pagination support
router.get('/products', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const search = (req.query.search as string || '').toLowerCase().trim();
    const category = req.query.category as string || '';
    const offset = (page - 1) * limit;

    let searchConditions = [];
    
    if (search) {
      searchConditions.push(
        or(
          like(sql`lower(${products.name})`, `%${search}%`),
          like(sql`lower(${products.sku})`, `%${search}%`),
          like(sql`lower(${products.description})`, `%${search}%`)
        ) as any
      );
    }

    if (category) {
      searchConditions.push(eq(products.category, category));
    }

    // Get total items for pagination
    const countResult = await db.select({ count: sql<number>`count(*)` })
      .from(products)
      .where(searchConditions.length > 0 ? and(...searchConditions) : undefined);

    const total = countResult[0] ? Number(countResult[0].count) : 0;

    // Get products with pagination limit to make sure responsive UI
    const sortBy = req.query.sortBy as string || 'name';
    let orderingSpec;
    if (sortBy === 'recent') {
      orderingSpec = desc(products.id);
    } else {
      orderingSpec = products.name;
    }

    const list = await db.select()
      .from(products)
      .where(searchConditions.length > 0 ? and(...searchConditions) : undefined)
      .orderBy(orderingSpec)
      .limit(limit)
      .offset(offset);

    // Fetch categories for filter dropdown
    const distinctCategoriesResult = await db.select({ category: products.category })
      .from(products)
      .groupBy(products.category);

    const categories = distinctCategoriesResult
      .map(c => c.category)
      .filter((v): v is string => !!v);

    res.json({
      products: list,
      total,
      page,
      limit,
      categories
    });
  } catch (error: any) {
    console.error('Failed to load products:', error);
    res.status(500).json({ error: 'Failed to retrieve products', details: error.message });
  }
});

// Fast autocomplete endpoint specifically for item adding (returns max 20)
router.get('/products/search', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const q = (req.query.q as string || '').toLowerCase().trim();

    if (!q) {
      // return a default small set of popular / first items
      const list = await db.select()
        .from(products)
        .limit(20);
      return res.json(list);
    }

    // Split search phrase into separate terms
    const terms = q.split(/\s+/).filter(Boolean);
    if (terms.length === 0) {
      const list = await db.select()
        .from(products)
        .limit(20);
      return res.json(list);
    }

    // For each term, construct a dynamic like match on name, sku, category, or description
    const termConditions = terms.map(term => {
      const termPattern = `%${term}%`;
      return or(
        like(sql`lower(${products.name})`, termPattern),
        like(sql`lower(${products.sku})`, termPattern),
        like(sql`lower(${products.category})`, termPattern),
        like(sql`lower(${products.description})`, termPattern)
      );
    });

    const list = await db.select()
      .from(products)
      .where(
        and(
          ...termConditions
        )
      )
      .limit(30);

    res.json(list);
  } catch (error: any) {
    console.error('Error during product autocomplete:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

router.post('/products', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userEmail = req.user!.email || 'unknown';
    if (!isOwner(userEmail)) {
      return res.status(403).json({ error: 'Unauthorized: Only the business owner can manage the product catalog.' });
    }

    const userId = req.user!.uid;
    const body: ProductData = req.body;

    const result = await db.insert(products)
      .values({
        userId,
        name: body.name,
        description: body.description || '',
        sku: body.sku || '',
        category: body.category || 'General',
        unit: body.unit || 'pcs',
        rate: body.rate || '0'
      })
      .returning();

    // Log product change action
    await logActivity(userEmail, 'PRODUCT_CHANGE', `Created catalog product: ${result[0].name} (SKU: ${result[0].sku || 'N/A'}) with Rate: ₹${result[0].rate}`);

    res.json(result[0]);
  } catch (error: any) {
    console.error('Failed to create product:', error);
    res.status(500).json({ error: 'Database addition failed', details: error.message });
  }
});

// Import massive volume logic (xlsx/csv rows posted block)
router.post('/products/import', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userEmail = req.user!.email || 'unknown';
    if (!isOwner(userEmail)) {
      return res.status(403).json({ error: 'Unauthorized: Only the business owner can manage the product catalog.' });
    }

    const userId = req.user!.uid;
    const rows = req.body as Partial<ProductData>[];

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No items provided for import' });
    }

    console.log(`User ${userId} requested bulk import of ${rows.length} product rows.`);

    const recordsToInsert = rows.map((r, idx) => ({
      userId,
      name: r.name || `Imported Item #${idx+1}`,
      description: r.description || '',
      sku: r.sku || `SKU-IMP-${Date.now()}-${idx}`,
      category: r.category || 'Imported',
      unit: r.unit || 'pcs',
      rate: r.rate || '0'
    }));

    // Chunk size 150 to prevent parameterized limits
    const batchSize = 150;
    let inserted = 0;
    for (let i = 0; i < recordsToInsert.length; i += batchSize) {
      const chunk = recordsToInsert.slice(i, i + batchSize);
      await db.insert(products).values(chunk);
      inserted += chunk.length;
    }

    // Log product import change
    await logActivity(userEmail, 'PRODUCT_CHANGE', `Imported ${inserted} products in bulk into the catalogue`);

    res.json({ success: true, count: inserted, message: 'Products imported successfully' });
  } catch (error: any) {
    console.error('Bulk import process failed:', error);
    res.status(500).json({ error: 'Import routine failed', details: error.message });
  }
});

router.put('/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userEmail = req.user!.email || 'unknown';
    if (!isOwner(userEmail)) {
      return res.status(403).json({ error: 'Unauthorized: Only the business owner can manage the product catalog.' });
    }

    const id = parseInt(req.params.id);
    const body: ProductData = req.body;

    const result = await db.update(products)
      .set({
        name: body.name,
        description: body.description || '',
        sku: body.sku || '',
        category: body.category || 'General',
        unit: body.unit || 'pcs',
        rate: body.rate || '0'
      })
      .where(eq(products.id, id))
      .returning();

    if (result.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Log product update change
    await logActivity(userEmail, 'PRODUCT_CHANGE', `Updated catalog product: ${result[0].name} (SKU: ${result[0].sku || 'N/A'}) with Rate: ₹${result[0].rate}`);

    res.json(result[0]);
  } catch (error: any) {
    console.error('Failed to update product:', error);
    res.status(500).json({ error: 'Failed to update product record', details: error.message });
  }
});

router.delete('/products/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userEmail = req.user!.email || 'unknown';
    if (!isOwner(userEmail)) {
      return res.status(403).json({ error: 'Unauthorized: Only the business owner can manage the product catalog.' });
    }

    const id = parseInt(req.params.id);

    // Fetch details before delete for the log
    const item = await db.select().from(products).where(eq(products.id, id)).limit(1);

    const result = await db.delete(products)
      .where(eq(products.id, id))
      .returning();

    if (result.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Log product deletion
    const itemName = item[0] ? item[0].name : `ID: ${id}`;
    const itemSku = item[0] ? item[0].sku : 'N/A';
    await logActivity(userEmail, 'PRODUCT_CHANGE', `Deleted catalog product: ${itemName} (SKU: ${itemSku || 'N/A'})`);

    res.json({ success: true, message: 'Product deleted' });
  } catch (error: any) {
    console.error('Failed to delete product:', error);
    res.status(500).json({ error: 'Failed to delete product record', details: error.message });
  }
});

// -----------------------------------------------------
// 5. DOCUMENTS ENGINE (QUOTATIONS & INVOICES)
// -----------------------------------------------------
// Fetch list of documents (Invoices/Quotations) with searchable summaries and metadata count
router.get('/documents', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const docType = req.query.docType as string; // 'QUOTATION' or 'INVOICE'
    const status = req.query.status as string;   // 'DRAFT', etc.
    const search = (req.query.search as string || '').toLowerCase().trim();

    let searchConditions = [];

    if (docType) {
      searchConditions.push(eq(documents.docType, docType));
    }
    if (status) {
      searchConditions.push(eq(documents.status, status));
    }
    if (search) {
      searchConditions.push(
        or(
          like(sql`lower(${documents.number})`, `%${search}%`),
          like(sql`lower(${documents.customerName})`, `%${search}%`),
          like(sql`lower(${documents.salesPerson})`, `%${search}%`)
        ) as any
      );
    }

    const list = await db.select()
      .from(documents)
      .where(searchConditions.length > 0 ? and(...searchConditions) : undefined)
      .orderBy(desc(documents.createdAt));

    res.json(list);
  } catch (error: any) {
    console.error('Failed to fetch documents list:', error);
    res.status(500).json({ error: 'Failed to load documents', details: error.message });
  }
});

// Get detailed document along with its corresponding nested items
router.get('/documents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);

    const documentResult = await db.select()
      .from(documents)
      .where(eq(documents.id, id));

    if (documentResult.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const itemsResult = await db.select()
      .from(documentItems)
      .where(eq(documentItems.documentId, id))
      .orderBy(documentItems.serialNumber);

    res.json({
      ...documentResult[0],
      items: itemsResult
    });
  } catch (error: any) {
    console.error('Failed to load document info:', error);
    res.status(500).json({ error: 'Database loading failure', details: error.message });
  }
});

// Create Document (along with items inside transaction)
router.post('/documents', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.uid;
    const body: DocumentData = req.body;
    const items: DocumentItemData[] = body.items || [];

    // Let's generate a quote/invoice number if none is supplied
    let docNumber = body.number;
    if (!docNumber) {
      const docTypeInitial = body.docType === 'QUOTATION' ? 'QT' : 'INV';
      const year = new Date().getFullYear();
      
      // Auto-increment estimate by counting globally
      const docCountResult = await db.select({ count: sql<number>`count(*)` })
        .from(documents)
        .where(eq(documents.docType, body.docType));
      const countNum = docCountResult[0] ? Number(docCountResult[0].count) : 0;
      docNumber = `${docTypeInitial}-${year}-${1000 + countNum + 1}`;
    }

    // Insert document header
    const insertedDoc = await db.insert(documents)
      .values({
        userId,
        docType: body.docType,
        number: docNumber,
        date: body.date || new Date().toISOString().split('T')[0],
        salesPerson: body.salesPerson || '',
        status: body.status || 'DRAFT',
        
        customerName: body.customerName,
        customerGst: body.customerGst || '',
        customerAddress: body.customerAddress || '',
        customerPhone: body.customerPhone || '',
        customerState: body.customerState || '',
        customerCity: body.customerCity || '',
        shippingAddress: body.shippingAddress || '',
        billingAddress: body.billingAddress || '',

        subTotal: body.subTotal || '0',
        taxInclusive: body.taxInclusive !== undefined ? body.taxInclusive : true,
        taxAmount: body.taxAmount || '0',
        rounding: body.rounding || '0',
        grandTotal: body.grandTotal || '0',
        amountInWords: body.amountInWords || ''
      })
      .returning();

    const newDocId = insertedDoc[0].id;

    // Insert document items
    if (items.length > 0) {
      const recordsToInsert = items.map(item => ({
        documentId: newDocId,
        serialNumber: item.serialNumber,
        productName: item.productName,
        description: item.description || '',
        quantity: item.quantity,
        rate: item.rate,
        discountPercent: item.discountPercent || '0',
        amount: item.amount,
        isAmountOverridden: item.isAmountOverridden || false
      }));

      await db.insert(documentItems).values(recordsToInsert);
    }

    // Record quotation/invoice creation activity
    const userEmail = req.user!.email || `${userId}@aistudio.com`;
    if (body.docType === 'QUOTATION') {
      await logActivity(userEmail, 'CREATE_QUOTATION', `Recorded quotation creation: ${docNumber} for customer "${body.customerName}" of amount ₹${body.grandTotal}`);
    } else {
      await logActivity(userEmail, 'CREATE_INVOICE', `Created Tax Invoice: ${docNumber} for customer "${body.customerName}" of amount ₹${body.grandTotal}`);
    }

    res.json({
      ...insertedDoc[0],
      items
    });
  } catch (error: any) {
    console.error('Failed to insert new document:', error);
    res.status(500).json({ error: 'Quotation/Invoice registration failed.', details: error.message });
  }
});

// Update Document (Updates header and drops & re-inserts items recursively)
router.put('/documents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const documentId = parseInt(req.params.id);
    const body: DocumentData = req.body;
    const items: DocumentItemData[] = body.items || [];

    // 1. Verify existence globally
    const originalDoc = await db.select()
      .from(documents)
      .where(eq(documents.id, documentId));

    if (originalDoc.length === 0) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    // 2. Update Header
    const updatedHeader = await db.update(documents)
      .set({
        number: body.number || originalDoc[0].number,
        date: body.date || originalDoc[0].date,
        salesPerson: body.salesPerson || '',
        status: body.status || originalDoc[0].status,
        
        customerName: body.customerName,
        customerGst: body.customerGst || '',
        customerAddress: body.customerAddress || '',
        customerPhone: body.customerPhone || '',
        customerState: body.customerState || '',
        customerCity: body.customerCity || '',
        shippingAddress: body.shippingAddress || '',
        billingAddress: body.billingAddress || '',

        subTotal: body.subTotal || '0',
        taxInclusive: body.taxInclusive !== undefined ? body.taxInclusive : true,
        taxAmount: body.taxAmount || '0',
        rounding: body.rounding || '0',
        grandTotal: body.grandTotal || '0',
        amountInWords: body.amountInWords || ''
      })
      .where(eq(documents.id, documentId))
      .returning();

    // 3. Re-inject line items cleanly: Delete previous and insert current
    await db.delete(documentItems).where(eq(documentItems.documentId, documentId));

    if (items.length > 0) {
      const recordsToInsert = items.map(item => ({
        documentId,
        serialNumber: item.serialNumber,
        productName: item.productName,
        description: item.description || '',
        quantity: item.quantity,
        rate: item.rate,
        discountPercent: item.discountPercent || '0',
        amount: item.amount,
        isAmountOverridden: item.isAmountOverridden || false
      }));

      await db.insert(documentItems).values(recordsToInsert);
    }

    res.json({
      ...updatedHeader[0],
      items
    });
  } catch (error: any) {
    console.error('Failed to update document:', error);
    res.status(500).json({ error: 'Failed to save document edit.', details: error.message });
  }
});

// Delete Document
router.delete('/documents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id);

    // Fetch details before delete for the log
    const docItem = await db.select().from(documents).where(eq(documents.id, id)).limit(1);

    // Explicitly delete key constraints first to avoid foreign key violations
    await db.delete(documentItems)
      .where(eq(documentItems.documentId, id));

    const result = await db.delete(documents)
      .where(eq(documents.id, id))
      .returning();

    if (result.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Log deletion
    if (docItem[0]) {
      const userEmail = req.user!.email || 'unknown';
      await logActivity(userEmail, 'DELETE_DOCUMENT', `Deleted ${docItem[0].docType.toLowerCase()}: ${docItem[0].number} for customer "${docItem[0].customerName}"`);
    }

    res.json({ success: true, message: 'Document deleted successfully.' });
  } catch (error: any) {
    console.error('Failed to delete document:', error);
    res.status(500).json({ error: 'Database deletion operation routine failed.', details: error.message });
  }
});

// 6. Action: Duplicate Document (creates clone as draft with progressive serial number)
router.post('/documents/:id/duplicate', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.uid;
    const documentId = parseInt(req.params.id);

    // Fetch the original document first globally
    const docResult = await db.select()
      .from(documents)
      .where(eq(documents.id, documentId));

    if (docResult.length === 0) {
      return res.status(404).json({ error: 'Original document to duplicate not found' });
    }

    const doc = docResult[0];

    // Fetch original items
    const docLineItems = await db.select()
      .from(documentItems)
      .where(eq(documentItems.documentId, documentId))
      .orderBy(documentItems.serialNumber);

    // Generate duplicate document number from global catalog count
    const prefix = doc.docType === 'QUOTATION' ? 'QT' : 'INV';
    const year = new Date().getFullYear();
    const docCountResult = await db.select({ count: sql<number>`count(*)` })
      .from(documents)
      .where(eq(documents.docType, doc.docType));
    const countNum = docCountResult[0] ? Number(docCountResult[0].count) : 0;
    const subNumber = `${prefix}-${year}-${1000 + countNum + 1}`;

    // Insert new cloned document
    const duplicatedDoc = await db.insert(documents)
      .values({
        userId,
        docType: doc.docType,
        number: `${subNumber}-DUP`,
        date: new Date().toISOString().split('T')[0],
        salesPerson: doc.salesPerson,
        status: 'DRAFT', // Duplicate restarts as draft
        
        customerName: doc.customerName,
        customerGst: doc.customerGst,
        customerAddress: doc.customerAddress,
        customerPhone: doc.customerPhone,
        customerState: doc.customerState,
        customerCity: doc.customerCity,
        shippingAddress: doc.shippingAddress,
        billingAddress: doc.billingAddress,

        subTotal: doc.subTotal,
        taxInclusive: doc.taxInclusive,
        taxAmount: doc.taxAmount,
        rounding: doc.rounding,
        grandTotal: doc.grandTotal,
        amountInWords: doc.amountInWords
      })
      .returning();

    const clonedId = duplicatedDoc[0].id;

    // Clone line items
    if (docLineItems.length > 0) {
      const recordsToInsert = docLineItems.map(item => ({
        documentId: clonedId,
        serialNumber: item.serialNumber,
        productName: item.productName,
        description: item.description,
        quantity: item.quantity,
        rate: item.rate,
        discountPercent: item.discountPercent,
        amount: item.amount,
        isAmountOverridden: item.isAmountOverridden
      }));

      await db.insert(documentItems).values(recordsToInsert);
    }

    // Log quotation creation activity if cloned document is a quotation
    const userEmail = req.user!.email || `${userId}@aistudio.com`;
    if (doc.docType === 'QUOTATION') {
      await logActivity(userEmail, 'CREATE_QUOTATION', `Recorded quotation creation (duplicate): ${subNumber}-DUP for customer "${doc.customerName}" of amount ₹${doc.grandTotal}`);
    }

    res.json({
      ...duplicatedDoc[0],
      items: docLineItems
    });
  } catch (error: any) {
    console.error('Failed to duplicate document:', error);
    res.status(500).json({ error: 'Duplication pipeline failed.', details: error.message });
  }
});

// 7. Action: Convert Quotation To Invoice (Converts historical quote into dedicated new invoice, marks quote as 'CONVERTED')
router.post('/documents/:id/convert', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.uid;
    const documentId = parseInt(req.params.id);

    // 1. Fetch original quote globally
    const docResult = await db.select()
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.docType, 'QUOTATION')));

    if (docResult.length === 0) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    const quote = docResult[0];

    // Get original items
    const originalLineItems = await db.select()
      .from(documentItems)
      .where(eq(documentItems.documentId, documentId))
      .orderBy(documentItems.serialNumber);

    // 2. Generate new Invoice serial number from global search
    const year = new Date().getFullYear();
    const invoiceCountResult = await db.select({ count: sql<number>`count(*)` })
      .from(documents)
      .where(eq(documents.docType, 'INVOICE'));
    const countNum = invoiceCountResult[0] ? Number(invoiceCountResult[0].count) : 0;
    const invoiceNo = `INV-${year}-${1000 + countNum + 1}`;

    // 3. Insert Invoice document
    const convertedInvoice = await db.insert(documents)
      .values({
        userId,
        docType: 'INVOICE',
        number: invoiceNo,
        date: new Date().toISOString().split('T')[0],
        salesPerson: quote.salesPerson,
        status: 'SAVED', // Invoices should be saved drafts
        
        customerName: quote.customerName,
        customerGst: quote.customerGst,
        customerAddress: quote.customerAddress,
        customerPhone: quote.customerPhone,
        customerState: quote.customerState,
        customerCity: quote.customerCity,
        shippingAddress: quote.shippingAddress,
        billingAddress: quote.billingAddress,

        subTotal: quote.subTotal,
        taxInclusive: quote.taxInclusive,
        taxAmount: quote.taxAmount,
        rounding: quote.rounding,
        grandTotal: quote.grandTotal,
        amountInWords: quote.amountInWords
      })
      .returning();

    const newInvoiceId = convertedInvoice[0].id;

    // 4. Copy line items
    if (originalLineItems.length > 0) {
      const recordsToInsert = originalLineItems.map(item => ({
        documentId: newInvoiceId,
        serialNumber: item.serialNumber,
        productName: item.productName,
        description: item.description,
        quantity: item.quantity,
        rate: item.rate,
        discountPercent: item.discountPercent,
        amount: item.amount,
        isAmountOverridden: item.isAmountOverridden
      }));

      await db.insert(documentItems).values(recordsToInsert);
    }

    // 5. Update parent quote status to CONVERTED
    await db.update(documents)
      .set({ status: 'CONVERTED' })
      .where(eq(documents.id, documentId));

    // Log transaction conversion
    const userEmail = req.user!.email || `${userId}@aistudio.com`;
    await logActivity(userEmail, 'CONVERT_QUOTATION', `Converted quotation ${quote.number} to Tax Invoice ${invoiceNo} for customer "${quote.customerName}"`);

    res.json({
      success: true,
      invoice: {
        ...convertedInvoice[0],
        items: originalLineItems
      }
    });
  } catch (error: any) {
    console.error('Failed to convert quotation to invoice:', error);
    res.status(500).json({ error: 'Convert process failed.', details: error.message });
  }
});

// -----------------------------------------------------
// 8. METRICS/STATISTICS FOR DASHBOARD CORNER
// -----------------------------------------------------
router.get('/dashboard-metrics', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    // Total quotations calculated globally
    const quotesCount = await db.select({ count: sql<number>`count(*)` })
      .from(documents)
      .where(eq(documents.docType, 'QUOTATION'));

    // Total invoices calculated globally
    const invoicesCount = await db.select({ count: sql<number>`count(*)` })
      .from(documents)
      .where(eq(documents.docType, 'INVOICE'));

    // Combined recent transactions globally (limit 6)
    const recentDocs = await db.select()
      .from(documents)
      .orderBy(desc(documents.createdAt))
      .limit(6);

    res.json({
      totalQuotes: quotesCount[0] ? Number(quotesCount[0].count) : 0,
      totalInvoices: invoicesCount[0] ? Number(invoicesCount[0].count) : 0,
      recent: recentDocs
    });
  } catch (error: any) {
    console.error('Failed to get dashboard metrics:', error);
    res.status(500).json({ error: 'Failed to access dashboard metrics.', details: error.message });
  }
});

// -----------------------------------------------------
// 9. ACTIVITY LOGS DISCOVERY
// -----------------------------------------------------
router.get('/activity-logs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const logs = await db.select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(40);
    res.json(logs);
  } catch (error: any) {
    console.error('Failed to fetch activity logs:', error);
    res.status(500).json({ error: 'Failed to retrieve active business logs.' });
  }
});

export default router;
