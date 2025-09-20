import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertBookSchema, updateBookSchema, insertInvoiceSchema, insertInvoiceItemSchema, type BookFilters, invoices, invoiceItems } from "@shared/schema";
import { fromZodError } from "zod-validation-error";
import { initializeBackupSystem, BackupSystem } from "./backup-system";
import { db } from "./db";
import { eq, isNull } from "drizzle-orm";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all books with optional filters
  app.get("/api/books", async (req, res) => {
    try {
      const filters: BookFilters = {
        search: req.query.search as string,
        category: req.query.category as string,
        stockStatus: req.query.stockStatus as 'in-stock' | 'low-stock' | 'out-of-stock',
      };

      // Remove undefined values
      Object.keys(filters).forEach(key => {
        if (filters[key as keyof BookFilters] === undefined || filters[key as keyof BookFilters] === '') {
          delete filters[key as keyof BookFilters];
        }
      });

      const books = await storage.getAllBooks(filters);
      res.json(books);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch books" });
    }
  });

  // Get a single book by ID
  app.get("/api/books/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid book ID" });
      }

      const book = await storage.getBook(id);
      if (!book) {
        return res.status(404).json({ message: "Book not found" });
      }

      res.json(book);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch book" });
    }
  });

  // Create a new book
  app.post("/api/books", async (req, res) => {
    try {
      const validation = insertBookSchema.safeParse(req.body);
      if (!validation.success) {
        const message = fromZodError(validation.error).toString();
        return res.status(400).json({ message });
      }

      const book = await storage.createBook(validation.data);
      res.status(201).json(book);
    } catch (error: any) {
      console.error('Error creating book:', error);
      res.status(500).json({ message: error.message || "Failed to create book" });
    }
  });

  // Update a book
  app.put("/api/books/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid book ID" });
      }

      const validation = updateBookSchema.safeParse(req.body);
      if (!validation.success) {
        const message = fromZodError(validation.error).toString();
        return res.status(400).json({ message });
      }

      const book = await storage.updateBook(id, validation.data);
      if (!book) {
        return res.status(404).json({ message: "Book not found" });
      }

      res.json(book);
    } catch (error) {
      res.status(500).json({ message: "Failed to update book" });
    }
  });

  // Delete a book (with constraint handling)
  app.delete("/api/books/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid book ID" });
      }

      // Supprimer d'abord les éléments de facture contenant ce livre
      const invoiceItemsToDelete = await db.select().from(invoiceItems).where(eq(invoiceItems.bookId, id));
      
      for (const item of invoiceItemsToDelete) {
        await db.delete(invoiceItems).where(eq(invoiceItems.id, item.id));
      }

      // Supprimer les factures/proformas vides
      const emptyInvoices = await db.select().from(invoices).leftJoin(invoiceItems, eq(invoices.id, invoiceItems.invoiceId)).where(isNull(invoiceItems.id));
      
      for (const invoice of emptyInvoices) {
        if (invoice.invoices) {
          await db.delete(invoices).where(eq(invoices.id, invoice.invoices.id));
        }
      }

      // Maintenant supprimer le livre
      const deleted = await storage.deleteBook(id);
      if (!deleted) {
        return res.status(404).json({ message: "Book not found" });
      }

      res.json({ message: "Livre supprimé avec succès" });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to delete book" });
    }
  });

  // Get book statistics
  app.get("/api/books/stats/overview", async (req, res) => {
    try {
      const stats = await storage.getBookStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch book statistics" });
    }
  });

  // Get low stock books
  app.get("/api/books/stats/low-stock", async (req, res) => {
    try {
      const books = await storage.getLowStockBooks();
      res.json(books);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch low stock books" });
    }
  });

  // Get out of stock books
  app.get("/api/books/stats/out-of-stock", async (req, res) => {
    try {
      const books = await storage.getOutOfStockBooks();
      res.json(books);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch out of stock books" });
    }
  });

  // Bulk update stock quantities
  app.patch("/api/books/bulk-update", async (req, res) => {
    try {
      const { updates } = req.body;
      
      if (!Array.isArray(updates)) {
        return res.status(400).json({ message: "Updates must be an array" });
      }

      const results = [];
      for (const update of updates) {
        const { id, quantity } = update;
        if (typeof id !== 'number' || typeof quantity !== 'number') {
          continue;
        }

        const book = await storage.updateBook(id, { quantity });
        if (book) {
          results.push(book);
        }
      }

      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Failed to perform bulk update" });
    }
  });

  // Invoice and Proforma routes
  app.get("/api/invoices", async (req, res) => {
    try {
      const type = req.query.type as string;
      const search = req.query.search as string;
      const status = req.query.status as string;

      let invoices = await storage.getAllInvoices();

      // Filter by type (proforma or invoice)
      if (type) {
        invoices = invoices.filter(invoice => invoice.type === type);
      }

      // Filter by search (invoice number or client name)
      if (search) {
        const searchLower = search.toLowerCase();
        invoices = invoices.filter(invoice => 
          invoice.invoiceNumber.toLowerCase().includes(searchLower) ||
          invoice.clientName.toLowerCase().includes(searchLower)
        );
      }

      // Filter by status
      if (status) {
        invoices = invoices.filter(invoice => invoice.status === status);
      }

      // Add items to each invoice for export functionality
      const invoicesWithItems = await Promise.all(
        invoices.map(async (invoice) => {
          const items = await storage.getInvoiceItems(invoice.id);
          return { ...invoice, items };
        })
      );

      res.json(invoicesWithItems);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid invoice ID" });
      }

      const invoice = await storage.getInvoice(id);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      const items = await storage.getInvoiceItems(id);
      res.json({ ...invoice, items });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", async (req, res) => {
    try {
      const { items = [], ...invoiceData } = req.body;
      const validation = insertInvoiceSchema.safeParse(invoiceData);
      if (!validation.success) {
        const message = fromZodError(validation.error).toString();
        return res.status(400).json({ message });
      }

      // Validate items
      const validatedItems = items.map((item: any) => {
        // Add invoiceId temporarily for validation
        const itemWithInvoiceId = { ...item, invoiceId: 1 };
        const itemValidation = insertInvoiceItemSchema.safeParse(itemWithInvoiceId);
        if (!itemValidation.success) {
          throw new Error(`Invalid item: ${fromZodError(itemValidation.error).toString()}`);
        }
        // Return without invoiceId as it will be set by storage
        const { invoiceId, ...validatedItem } = itemValidation.data;
        return validatedItem;
      });

      // Generate invoice number
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      
      const prefix = validation.data.type === 'proforma' ? 'PF' : 'INV';
      const invoiceNumber = `${prefix}-${year}${month}${day}-${random}`;

      const invoice = await storage.createInvoice({
        ...validation.data,
      }, validatedItems);

      res.status(201).json(invoice);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to create invoice" });
    }
  });

  app.put("/api/invoices/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid invoice ID" });
      }

      const invoice = await storage.updateInvoice(id, req.body);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      res.json(invoice);
    } catch (error) {
      res.status(500).json({ message: "Failed to update invoice" });
    }
  });

  // Update invoice status (for inventory management)
  app.patch("/api/invoices/:id/status", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid invoice ID" });
      }

      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ message: "Status is required" });
      }

      const invoice = await storage.updateInvoiceStatus(id, status);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      res.json(invoice);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to update invoice status" });
    }
  });

  // Validate proforma (removes items definitively from stock)
  app.patch("/api/proformas/:id/validate", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid proforma ID" });
      }

      const validatedProforma = await storage.validateProforma(id);
      if (!validatedProforma) {
        return res.status(404).json({ message: "Proforma not found or already validated" });
      }

      res.json(validatedProforma);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to validate proforma" });
    }
  });

  // Cancel proforma (restores stock)
  app.patch("/api/proformas/:id/cancel", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid proforma ID" });
      }

      const cancelledProforma = await storage.cancelProforma(id);
      if (!cancelledProforma) {
        return res.status(404).json({ message: "Proforma not found or cannot be cancelled" });
      }

      res.json(cancelledProforma);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to cancel proforma" });
    }
  });

  app.delete("/api/invoices/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid invoice ID" });
      }

      const deleted = await storage.deleteInvoice(id);
      if (!deleted) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  // Customer routes
  app.get("/api/customers", async (req, res) => {
    try {
      const customers = await storage.getAllCustomers();
      res.json(customers);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/customers/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const customer = await storage.getCustomer(id);
      if (!customer) {
        return res.status(404).json({ message: "Client non trouvé" });
      }
      res.json(customer);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/customers", async (req, res) => {
    try {
      const customer = await storage.createCustomer(req.body);
      res.status(201).json(customer);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/customers/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const customer = await storage.updateCustomer(id, req.body);
      if (!customer) {
        return res.status(404).json({ message: "Client non trouvé" });
      }
      res.json(customer);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/customers/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteCustomer(id);
      if (!deleted) {
        return res.status(404).json({ message: "Client non trouvé" });
      }
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Routes pour le système de sauvegarde
  let backupSystem: BackupSystem | null = null;

  // Configuration du système de sauvegarde
  app.post("/api/backup/configure", async (req, res) => {
    try {
      const { userEmail, frequency, includeSourceCode } = req.body;
      
      if (!userEmail || !userEmail.includes('@')) {
        return res.status(400).json({ message: "Email valide requis" });
      }

      // Arrêter l'ancien système s'il existe
      if (backupSystem) {
        console.log("Arrêt du système de sauvegarde précédent");
      }

      // Créer nouveau système
      backupSystem = new (await import("./backup-system")).BackupSystem({
        userEmail,
        frequency: frequency || 'weekly',
        includeSourceCode: includeSourceCode !== false
      });

      res.json({ 
        message: "Système de sauvegarde configuré avec succès",
        config: { userEmail, frequency: frequency || 'weekly', includeSourceCode: includeSourceCode !== false }
      });
    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors de la configuration: " + error.message });
    }
  });

  // Génération des fichiers de sauvegarde pour téléchargement
  app.get("/api/backup/download/:format", async (req, res) => {
    try {
      const { format } = req.params;
      
      if (!['sql', 'csv', 'json'].includes(format)) {
        return res.status(400).json({ message: "Format non supporté. Utilisez: sql, csv, ou json" });
      }

      const { generateBackupFiles } = await import("./download-backup");
      const backupFiles = await generateBackupFiles();
      
      const timestamp = new Date().toISOString().split('T')[0];
      let content = '';
      let filename = '';
      let contentType = '';

      switch (format) {
        case 'sql':
          content = backupFiles.sql;
          filename = `sauvegarde-database-${timestamp}.sql`;
          contentType = 'application/sql';
          break;
        case 'csv':
          content = '\uFEFF' + backupFiles.csv; // BOM UTF-8 pour Excel
          filename = `inventaire-${timestamp}.csv`;
          contentType = 'text/csv; charset=utf-8';
          break;
        case 'json':
          content = backupFiles.json;
          filename = `sauvegarde-complete-${timestamp}.json`;
          contentType = 'application/json';
          break;
      }

      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', contentType);
      res.send(content);
    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors de la génération: " + error.message });
    }
  });

  // Génération d'une archive complète
  app.get("/api/backup/download-all", async (req, res) => {
    try {
      const { generateBackupFiles } = await import("./download-backup");
      const backupFiles = await generateBackupFiles();
      
      const timestamp = new Date().toISOString().split('T')[0];
      
      // Créer un fichier texte avec tous les formats
      let allContent = `=== SAUVEGARDE COMPLETE - ${timestamp} ===\n\n`;
      allContent += `Date: ${new Date().toLocaleString('fr-FR')}\n`;
      allContent += `Système: Gestion d'Inventaire\n\n`;
      
      allContent += `=== 1. BASE DE DONNEES (SQL) ===\n`;
      allContent += backupFiles.sql;
      allContent += `\n\n=== 2. DONNEES LISIBLES (CSV) ===\n`;
      allContent += backupFiles.csv;
      allContent += `\n\n=== 3. DONNEES STRUCTUREES (JSON) ===\n`;
      allContent += backupFiles.json;

      res.setHeader('Content-Disposition', `attachment; filename="sauvegarde-complete-${timestamp}.txt"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(allContent);
    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors de la génération: " + error.message });
    }
  });

  // Sauvegarde complète ZIP (base + code)
  app.get("/api/backup/complete", async (req, res) => {
    try {
      console.log("Génération de la sauvegarde complète ZIP...");
      
      const { generateBackupFiles } = await import("./download-backup");
      const backupFiles = await generateBackupFiles();
      const timestamp = new Date().toISOString().split('T')[0];
      
      // Créer l'archive ZIP
      const archiver = require('archiver');
      const archive = archiver('zip', { zlib: { level: 9 } });
      
      res.setHeader('Content-Disposition', `attachment; filename="sauvegarde-complete-${timestamp}.zip"`);
      res.setHeader('Content-Type', 'application/zip');
      
      archive.pipe(res);
      
      // Ajouter les fichiers de sauvegarde
      archive.append(backupFiles.sql, { name: `database-${timestamp}.sql` });
      archive.append(backupFiles.csv, { name: `inventaire-${timestamp}.csv` });
      archive.append(backupFiles.json, { name: `donnees-${timestamp}.json` });
      
      // Ajouter le code source
      const fs = require('fs');
      const path = require('path');
      
      // Fonction récursive pour ajouter tous les fichiers
      const addDirectoryToArchive = (dirPath: string, archivePath: string) => {
        const items = fs.readdirSync(dirPath);
        
        for (const item of items) {
          const fullPath = path.join(dirPath, item);
          const archiveItemPath = path.join(archivePath, item);
          
          if (fs.statSync(fullPath).isDirectory()) {
            // Ignorer certains dossiers
            if (!['node_modules', '.git', 'dist', '.replit'].includes(item)) {
              addDirectoryToArchive(fullPath, archiveItemPath);
            }
          } else {
            // Ignorer certains fichiers
            if (!item.endsWith('.log') && !item.includes('backup') && !item.endsWith('.tar.gz')) {
              archive.file(fullPath, { name: archiveItemPath });
            }
          }
        }
      };
      
      // Ajouter le code source
      addDirectoryToArchive('.', 'code-source');
      
      // Finaliser l'archive
      await archive.finalize();
      
    } catch (error: any) {
      console.error('Erreur sauvegarde complète:', error);
      res.status(500).json({ message: "Erreur lors de la création ZIP: " + error.message });
    }
  });

  // Envoi par email
  app.post("/api/backup/email", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email || !email.includes('@')) {
        return res.status(400).json({ message: "Email valide requis" });
      }

      console.log(`Envoi de la sauvegarde par email à: ${email}`);
      
      const { sendBackupEmail } = await import("./simple-backup");
      const success = await sendBackupEmail(email);
      
      if (success) {
        res.json({ message: "Email envoyé avec succès" });
      } else {
        res.status(500).json({ message: "Échec de l'envoi email" });
      }
    } catch (error: any) {
      console.error('Erreur envoi email:', error);
      res.status(500).json({ message: "Erreur lors de l'envoi: " + error.message });
    }
  });

  // Démarrage automatique des sauvegardes
  app.post("/api/backup/start", async (req, res) => {
    try {
      const { userEmail, frequency } = req.body;
      
      if (!userEmail || !userEmail.includes('@')) {
        return res.status(400).json({ message: "Email valide requis" });
      }

      if (backupSystem) {
        return res.status(400).json({ message: "Système de sauvegarde déjà actif" });
      }

      const { BackupSystem: BackupSystemClass } = await import("./backup-system");
      backupSystem = new BackupSystemClass({
        userEmail,
        frequency: frequency || 'weekly',
        includeSourceCode: true
      });

      backupSystem.startScheduledBackups();

      res.json({ 
        message: "Sauvegardes automatiques démarrées",
        frequency: frequency || 'weekly',
        email: userEmail
      });
    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors du démarrage: " + error.message });
    }
  });

  // Route pour supprimer des livres spécifiques (en gérant les contraintes)
  app.delete("/api/books/bulk-delete", async (req, res) => {
    try {
      const { bookIds } = req.body;

      if (!Array.isArray(bookIds) || bookIds.length === 0) {
        return res.status(400).json({ message: "Liste de livres requise" });
      }

      let successCount = 0;
      const errors: string[] = [];

      for (const bookId of bookIds) {
        try {
          // Supprimer d'abord les éléments de facture contenant ce livre
          const invoiceItemsToDelete = await db.select().from(invoiceItems).where(eq(invoiceItems.bookId, bookId));
          
          for (const item of invoiceItemsToDelete) {
            await db.delete(invoiceItems).where(eq(invoiceItems.id, item.id));
          }

          // Supprimer les factures/proformas vides
          const emptyInvoices = await db.select().from(invoices).leftJoin(invoiceItems, eq(invoices.id, invoiceItems.invoiceId)).where(isNull(invoiceItems.id));
          
          for (const invoice of emptyInvoices) {
            if (invoice.invoices) {
              await db.delete(invoices).where(eq(invoices.id, invoice.invoices.id));
            }
          }

          // Maintenant supprimer le livre
          await storage.deleteBook(bookId);
          successCount++;
        } catch (error: any) {
          errors.push(`Livre ID ${bookId}: ${error.message}`);
        }
      }

      res.json({
        message: "Suppression terminée",
        successCount,
        errors
      });

    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors de la suppression: " + error.message });
    }
  });

  // Route pour vider complètement le stock
  app.delete("/api/inventory/clear-all", async (req, res) => {
    try {
      // Supprimer d'abord toutes les factures et proformas
      const invoices = await storage.getAllInvoices();
      for (const invoice of invoices) {
        await storage.deleteInvoice(invoice.id);
      }

      // Maintenant supprimer tous les livres
      const books = await storage.getAllBooks();
      let successCount = 0;
      const errors: string[] = [];

      for (const book of books) {
        try {
          await storage.deleteBook(book.id);
          successCount++;
        } catch (error: any) {
          errors.push(`Livre ${book.title}: ${error.message}`);
        }
      }

      res.json({
        message: "Stock vidé avec succès",
        invoicesDeleted: invoices.length,
        booksDeleted: successCount,
        errors: errors
      });

    } catch (error: any) {
      res.status(500).json({ message: "Erreur lors du vidage du stock: " + error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
