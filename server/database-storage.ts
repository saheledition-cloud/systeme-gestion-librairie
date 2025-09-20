import { books, invoices, invoiceItems, customers, type Book, type InsertBook, type UpdateBook, type BookStats, type BookFilters, type Invoice, type InsertInvoice, type InvoiceItem, type InsertInvoiceItem, type Customer, type InsertCustomer } from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, sum, sql, like, and, or } from "drizzle-orm";

export interface IStorage {
  // Book CRUD operations
  getBook(id: number): Promise<Book | undefined>;
  getAllBooks(filters?: BookFilters): Promise<Book[]>;
  createBook(book: InsertBook): Promise<Book>;
  updateBook(id: number, book: UpdateBook): Promise<Book | undefined>;
  deleteBook(id: number): Promise<boolean>;
  
  // Statistics and reporting
  getBookStats(): Promise<BookStats>;
  getLowStockBooks(): Promise<Book[]>;
  getOutOfStockBooks(): Promise<Book[]>;

  // Invoice and Proforma operations
  getAllInvoices(): Promise<Invoice[]>;
  getInvoice(id: number): Promise<Invoice | undefined>;
  createInvoice(invoice: InsertInvoice, items: InsertInvoiceItem[]): Promise<Invoice>;
  updateInvoice(id: number, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  updateInvoiceStatus(id: number, status: string): Promise<Invoice | undefined>;
  validateProforma(id: number): Promise<Invoice | undefined>;
  cancelProforma(id: number): Promise<Invoice | undefined>;
  deleteInvoice(id: number): Promise<boolean>;
  getInvoiceItems(invoiceId: number): Promise<InvoiceItem[]>;
  addInvoiceItem(item: InsertInvoiceItem): Promise<InvoiceItem>;
  updateInvoiceItem(id: number, item: Partial<InsertInvoiceItem>): Promise<InvoiceItem | undefined>;
  deleteInvoiceItem(id: number): Promise<boolean>;

  // Customer operations
  getAllCustomers(): Promise<Customer[]>;
  getCustomer(id: number): Promise<Customer | undefined>;
  createCustomer(customer: InsertCustomer): Promise<Customer>;
  updateCustomer(id: number, customer: Partial<InsertCustomer>): Promise<Customer | undefined>;
  deleteCustomer(id: number): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  constructor() {
    this.initializeTestCustomer();
  }

  private async initializeTestCustomer() {
    try {
      const existingCustomers = await db.select().from(customers).limit(1);
      if (existingCustomers.length === 0) {
        await db.insert(customers).values({
          name: "Librairie Al-Kitab",
          address: "123 Rue des Livres, Alger",
          phone: "+213 21 123 456",
          email: "contact@al-kitab.dz"
        });
      }
    } catch (error) {
      console.log("Test customer initialization skipped");
    }
  }

  // Book operations
  async getBook(id: number): Promise<Book | undefined> {
    const [book] = await db.select().from(books).where(eq(books.id, id));
    return book || undefined;
  }

  async getAllBooks(filters?: BookFilters): Promise<Book[]> {
    let query = db.select().from(books);
    
    if (filters) {
      const conditions = [];
      
      if (filters.search) {
        conditions.push(
          or(
            like(books.title, `%${filters.search}%`),
            like(books.author, `%${filters.search}%`),
            like(books.isbn, `%${filters.search}%`)
          )
        );
      }
      
      if (filters.category) {
        conditions.push(eq(books.category, filters.category));
      }
      
      if (filters.stockStatus) {
        if (filters.stockStatus === 'out-of-stock') {
          conditions.push(eq(books.quantity, 0));
        } else if (filters.stockStatus === 'low-stock') {
          conditions.push(and(
            sql`${books.quantity} > 0`,
            sql`${books.quantity} <= ${books.lowStockThreshold}`
          ));
        } else if (filters.stockStatus === 'in-stock') {
          conditions.push(sql`${books.quantity} > ${books.lowStockThreshold}`);
        }
      }

      if (filters.type) {
        conditions.push(eq(books.type, filters.type));
      }
      
      if (conditions.length > 0) {
        query = query.where(and(...conditions)) as typeof query;
      }
    }
    
    return await query.orderBy(desc(books.createdAt));
  }

  async createBook(insertBook: InsertBook): Promise<Book> {
    const [book] = await db.insert(books).values(insertBook).returning();
    return book;
  }

  async updateBook(id: number, updateBook: UpdateBook): Promise<Book | undefined> {
    const [book] = await db.update(books).set(updateBook).where(eq(books.id, id)).returning();
    return book || undefined;
  }

  async deleteBook(id: number): Promise<boolean> {
    try {
      // Vérifier si le livre est utilisé dans des factures/proformas
      const usedInInvoices = await db.select({ count: count() })
        .from(invoiceItems)
        .where(eq(invoiceItems.bookId, id));
      
      if (usedInInvoices[0]?.count > 0) {
        throw new Error('Impossible de supprimer ce livre car il est utilisé dans des factures ou proformas existantes');
      }
      
      const result = await db.delete(books).where(eq(books.id, id));
      return true;
    } catch (error: any) {
      console.error('Erreur lors de la suppression du livre:', error);
      if (error.message?.includes('Impossible de supprimer')) {
        throw error;
      }
      if (error.code === '23503') {
        throw new Error('Impossible de supprimer ce livre car il est utilisé dans des factures ou proformas existantes');
      }
      throw new Error('Erreur lors de la suppression du livre');
    }
  }

  async getBookStats(): Promise<BookStats> {
    const [stats] = await db.select({
      totalBooks: count(),
      totalValue: sum(sql`${books.price} * ${books.quantity}`),
    }).from(books);

    const [lowStock] = await db.select({ count: count() }).from(books)
      .where(and(
        sql`${books.quantity} > 0`,
        sql`${books.quantity} < 3`
      ));

    const [outOfStock] = await db.select({ count: count() }).from(books)
      .where(eq(books.quantity, 0));

    return {
      totalBooks: stats.totalBooks || 0,
      totalValue: parseFloat(stats.totalValue || '0'),
      lowStock: lowStock.count || 0,
      outOfStock: outOfStock.count || 0,
    };
  }

  async getLowStockBooks(): Promise<Book[]> {
    return await db.select().from(books)
      .where(and(
        sql`${books.quantity} > 0`,
        sql`${books.quantity} < 3`
      ))
      .orderBy(books.quantity);
  }

  async getOutOfStockBooks(): Promise<Book[]> {
    return await db.select().from(books)
      .where(eq(books.quantity, 0))
      .orderBy(books.title);
  }

  // Invoice operations
  async getAllInvoices(): Promise<Invoice[]> {
    return await db.select().from(invoices).orderBy(desc(invoices.createdAt));
  }

  async getInvoice(id: number): Promise<Invoice | undefined> {
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id));
    return invoice || undefined;
  }

  async createInvoice(insertInvoice: InsertInvoice, items: InsertInvoiceItem[] = []): Promise<Invoice> {
    const invoiceNumber = insertInvoice.type === "proforma" 
      ? `PRF-${Date.now().toString().slice(-4)}`
      : `INV-${Date.now().toString().slice(-4)}`;

    const [invoice] = await db.insert(invoices).values({
      ...insertInvoice,
      invoiceNumber,
      validated: false,
      stockReserved: false
    }).returning();

    // Add items and manage inventory
    for (const item of items) {
      await db.insert(invoiceItems).values({
        ...item,
        invoiceId: invoice.id
      });

      // Reserve stock for proformas
      if (insertInvoice.type === 'proforma') {
        await db.update(books)
          .set({ quantity: sql`${books.quantity} - ${item.quantity}` })
          .where(eq(books.id, item.bookId));
      }
    }

    return invoice;
  }

  async updateInvoice(id: number, updateInvoice: Partial<InsertInvoice>): Promise<Invoice | undefined> {
    const [invoice] = await db.update(invoices).set(updateInvoice).where(eq(invoices.id, id)).returning();
    return invoice || undefined;
  }

  async updateInvoiceStatus(id: number, newStatus: string): Promise<Invoice | undefined> {
    const [invoice] = await db.update(invoices)
      .set({ status: newStatus })
      .where(eq(invoices.id, id))
      .returning();
    return invoice || undefined;
  }

  async validateProforma(id: number): Promise<Invoice | undefined> {
    const invoice = await this.getInvoice(id);
    if (!invoice || invoice.type !== 'proforma' || invoice.validated) {
      return undefined;
    }

    // Déduire le stock lors de la validation
    const items = await this.getInvoiceItems(id);
    for (const item of items) {
      const book = await this.getBook(item.bookId);
      if (book && book.quantity >= item.quantity) {
        await db.update(books)
          .set({ quantity: sql`${books.quantity} - ${item.quantity}` })
          .where(eq(books.id, item.bookId));
      }
    }

    const [updatedInvoice] = await db.update(invoices)
      .set({ validated: true, status: 'validated', stockReserved: true })
      .where(eq(invoices.id, id))
      .returning();
    return updatedInvoice || undefined;
  }

  async cancelProforma(id: number): Promise<Invoice | undefined> {
    const invoice = await this.getInvoice(id);
    if (!invoice || invoice.type !== 'proforma') {
      console.log(`Proforma ${id} non trouvé ou n'est pas un proforma`);
      return undefined;
    }

    // Si déjà annulé, retourner directement
    if (invoice.status === 'cancelled') {
      console.log(`Proforma ${id} déjà annulé`);
      return invoice;
    }

    // Récupérer tous les articles du proforma
    const items = await this.getInvoiceItems(id);
    console.log(`Annulation proforma ${id}: ${items.length} articles à restaurer`);

    // Restaurer le stock pour chaque article
    for (const item of items) {
      try {
        // Vérifier que le livre existe encore
        const book = await this.getBook(item.bookId);
        if (!book) {
          console.warn(`Livre ${item.bookId} non trouvé lors de la restauration du stock`);
          continue;
        }

        const oldQuantity = book.quantity;
        const restoreQuantity = item.quantity;
        
        // Restaurer le stock
        await db.update(books)
          .set({ quantity: sql`${books.quantity} + ${restoreQuantity}` })
          .where(eq(books.id, item.bookId));
        
        console.log(`Stock restauré pour livre ${item.bookId}: ${oldQuantity} + ${restoreQuantity} = ${oldQuantity + restoreQuantity}`);
      } catch (error) {
        console.error(`Erreur lors de la restauration du stock pour le livre ${item.bookId}:`, error);
      }
    }

    // Marquer le proforma comme annulé
    const [updatedInvoice] = await db.update(invoices)
      .set({ status: 'cancelled', validated: false, stockReserved: false })
      .where(eq(invoices.id, id))
      .returning();
    
    console.log(`Proforma ${id} annulé avec succès`);
    return updatedInvoice || undefined;
  }

  async deleteInvoice(id: number): Promise<boolean> {
    await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, id));
    const result = await db.delete(invoices).where(eq(invoices.id, id));
    return (result.rowCount || 0) > 0;
  }

  async getInvoiceItems(invoiceId: number): Promise<InvoiceItem[]> {
    return await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
  }

  async addInvoiceItem(item: InsertInvoiceItem): Promise<InvoiceItem> {
    const [invoiceItem] = await db.insert(invoiceItems).values(item).returning();
    return invoiceItem;
  }

  async updateInvoiceItem(id: number, updateItem: Partial<InsertInvoiceItem>): Promise<InvoiceItem | undefined> {
    const [item] = await db.update(invoiceItems).set(updateItem).where(eq(invoiceItems.id, id)).returning();
    return item || undefined;
  }

  async deleteInvoiceItem(id: number): Promise<boolean> {
    const result = await db.delete(invoiceItems).where(eq(invoiceItems.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Customer operations
  async getAllCustomers(): Promise<Customer[]> {
    return await db.select().from(customers).orderBy(customers.name);
  }

  async getCustomer(id: number): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id));
    return customer || undefined;
  }

  async createCustomer(insertCustomer: InsertCustomer): Promise<Customer> {
    const [customer] = await db.insert(customers).values(insertCustomer).returning();
    return customer;
  }

  async updateCustomer(id: number, updateCustomer: Partial<InsertCustomer>): Promise<Customer | undefined> {
    const [customer] = await db.update(customers).set(updateCustomer).where(eq(customers.id, id)).returning();
    return customer || undefined;
  }

  async deleteCustomer(id: number): Promise<boolean> {
    const result = await db.delete(customers).where(eq(customers.id, id));
    return (result.rowCount || 0) > 0;
  }
}

export const storage = new DatabaseStorage();