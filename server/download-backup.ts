import { db } from './db';
import { books, customers, invoices, invoiceItems } from '@shared/schema';

export async function generateBackupFiles(): Promise<{ sql: string; csv: string; json: string }> {
  console.log('Génération des fichiers de sauvegarde...');
  
  const timestamp = new Date().toISOString().split('T')[0];
  
  // Récupération de toutes les données
  const allBooks = await db.select().from(books);
  const allCustomers = await db.select().from(customers);
  const allInvoices = await db.select().from(invoices);
  const allInvoiceItems = await db.select().from(invoiceItems);

  // === FICHIER SQL ===
  let sqlContent = `-- Sauvegarde complète de la base de données\n`;
  sqlContent += `-- Date: ${new Date().toLocaleString('fr-FR')}\n`;
  sqlContent += `-- Livres: ${allBooks.length} | Clients: ${allCustomers.length} | Factures: ${allInvoices.length}\n\n`;
  
  // Livres
  sqlContent += `-- ===== LIVRES (${allBooks.length}) =====\n`;
  sqlContent += `DELETE FROM books;\n`;
  for (const book of allBooks) {
    const title = book.title.replace(/'/g, "''");
    const author = book.author.replace(/'/g, "''");
    const isbn = book.isbn ? `'${book.isbn}'` : 'NULL';
    const publisher = book.publisher ? `'${book.publisher.replace(/'/g, "''")}'` : 'NULL';
    const category = book.category ? `'${book.category.replace(/'/g, "''")}'` : 'NULL';
    const specialty = book.specialty ? `'${book.specialty.replace(/'/g, "''")}'` : 'NULL';
    const description = book.description ? `'${book.description.replace(/'/g, "''")}'` : 'NULL';
    
    sqlContent += `INSERT INTO books (title, author, isbn, publisher, "publishYear", category, specialty, quantity, price, "lowStockThreshold", description) VALUES ('${title}', '${author}', ${isbn}, ${publisher}, ${book.publishYear || 'NULL'}, ${category}, ${specialty}, ${book.quantity}, ${book.price}, ${book.lowStockThreshold}, ${description});\n`;
  }

  // Clients
  sqlContent += `\n-- ===== CLIENTS (${allCustomers.length}) =====\n`;
  sqlContent += `DELETE FROM customers;\n`;
  for (const customer of allCustomers) {
    const name = customer.name.replace(/'/g, "''");
    const address = customer.address ? `'${customer.address.replace(/'/g, "''")}'` : 'NULL';
    const phone = customer.phone ? `'${customer.phone}'` : 'NULL';
    const email = customer.email ? `'${customer.email}'` : 'NULL';
    
    sqlContent += `INSERT INTO customers (name, address, phone, email) VALUES ('${name}', ${address}, ${phone}, ${email});\n`;
  }

  // Factures
  sqlContent += `\n-- ===== FACTURES/PROFORMAS (${allInvoices.length}) =====\n`;
  sqlContent += `DELETE FROM invoices;\n`;
  for (const invoice of allInvoices) {
    const clientName = invoice.clientName.replace(/'/g, "''");
    const notes = invoice.notes ? `'${invoice.notes.replace(/'/g, "''")}'` : 'NULL';
    
    sqlContent += `INSERT INTO invoices (type, status, "invoiceNumber", notes, "customerId", "clientName", "clientAddress", "clientPhone", "clientEmail", "totalAmount", "discountAmount", validated, "stockReserved") VALUES ('${invoice.type}', '${invoice.status}', '${invoice.invoiceNumber}', ${notes}, ${invoice.customerId || 'NULL'}, '${clientName}', ${invoice.clientAddress ? `'${invoice.clientAddress}'` : 'NULL'}, ${invoice.clientPhone ? `'${invoice.clientPhone}'` : 'NULL'}, ${invoice.clientEmail ? `'${invoice.clientEmail}'` : 'NULL'}, ${invoice.totalAmount}, ${invoice.discountAmount || 0}, ${invoice.validated}, ${invoice.stockReserved});\n`;
  }

  // === FICHIER CSV ===
  let csvContent = 'Titre;Auteur;ISBN;Editeur;Annee;Categorie;Specialite;Stock;Prix_DA;Seuil;Valeur_DA;Statut;Description\n';
  
  // Filtrer pour exclure les livres en rupture
  const availableBooks = allBooks.filter(book => book.quantity > 0);
  
  for (const book of availableBooks) {
    const price = typeof book.price === 'string' ? parseFloat(book.price) : book.price;
    const stockValue = book.quantity * price;
    const threshold = book.lowStockThreshold ?? 5;
    let stockStatus = '';
    if (book.quantity <= threshold) {
      stockStatus = 'STOCK_FAIBLE';
    } else {
      stockStatus = 'EN_STOCK';
    }
    
    // Nettoyer seulement les caractères problématiques pour CSV, garder l'UTF-8
    const cleanTitle = (book.title || '').replace(/[;\n\r"]/g, ' ').trim();
    const cleanAuthor = (book.author || '').replace(/[;\n\r"]/g, ' ').trim();
    const cleanISBN = (book.isbn || '').replace(/[;\n\r"]/g, '').trim();
    const cleanPublisher = (book.publisher || '').replace(/[;\n\r"]/g, ' ').trim();
    const cleanCategory = (book.category || '').replace(/[;\n\r"]/g, ' ').trim();
    const cleanSpecialty = (book.specialty || '').replace(/[;\n\r"]/g, ' ').trim();
    const cleanDescription = (book.description || '').replace(/[;\n\r"]/g, ' ').trim();
    
    csvContent += `${cleanTitle};${cleanAuthor};${cleanISBN};${cleanPublisher};${book.publishYear || ''};${cleanCategory};${cleanSpecialty};${book.quantity};${price};${threshold};${stockValue.toFixed(2)};${stockStatus};${cleanDescription}\n`;
  }

  // Ajouter un résumé simple en fin de fichier
  csvContent += `\nRESUME:\n`;
  const stockSummary = {
    enStock: allBooks.filter(book => book.quantity > (book.lowStockThreshold ?? 5)).length,
    stockFaible: allBooks.filter(book => book.quantity > 0 && book.quantity <= (book.lowStockThreshold ?? 5)).length,
    rupture: allBooks.filter(book => book.quantity === 0).length,
    valeurTotale: allBooks.reduce((sum, book) => {
      const price = typeof book.price === 'string' ? parseFloat(book.price) : book.price;
      return sum + (book.quantity * price);
    }, 0)
  };
  
  csvContent += `Total livres;${allBooks.length}\n`;
  csvContent += `En stock;${stockSummary.enStock}\n`;
  csvContent += `Stock faible;${stockSummary.stockFaible}\n`;
  csvContent += `Rupture;${stockSummary.rupture}\n`;
  csvContent += `Valeur totale DA;${stockSummary.valeurTotale.toFixed(2)}\n`;

  // === FICHIER JSON ===
  const jsonData = {
    metadata: {
      timestamp: new Date().toISOString(),
      version: "1.0",
      description: "Sauvegarde complète du système de gestion d'inventaire",
      stats: {
        books: allBooks.length,
        customers: allCustomers.length,
        invoices: allInvoices.length,
        invoiceItems: allInvoiceItems.length
      }
    },
    data: {
      books: allBooks,
      customers: allCustomers,
      invoices: allInvoices,
      invoiceItems: allInvoiceItems
    }
  };

  const jsonContent = JSON.stringify(jsonData, null, 2);

  return {
    sql: sqlContent,
    csv: csvContent,
    json: jsonContent
  };
}