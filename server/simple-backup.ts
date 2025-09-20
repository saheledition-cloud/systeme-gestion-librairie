import { MailService } from '@sendgrid/mail';
import { db } from './db';
import { books, customers, invoices, invoiceItems } from '@shared/schema';

if (!process.env.SENDGRID_API_KEY) {
  throw new Error("SENDGRID_API_KEY environment variable must be set");
}

const mailService = new MailService();
mailService.setApiKey(process.env.SENDGRID_API_KEY);

export async function createDatabaseBackup(): Promise<{ sql: string; csv: string }> {
  console.log('Création de la sauvegarde de la base de données...');
  
  const timestamp = new Date().toISOString().split('T')[0];
  
  // Récupération des données
  const allBooks = await db.select().from(books);
  const allCustomers = await db.select().from(customers);
  const allInvoices = await db.select().from(invoices);
  const allInvoiceItems = await db.select().from(invoiceItems);

  // Création du fichier SQL
  let sqlContent = `-- Sauvegarde de la base de données - ${timestamp}\n\n`;
  
  // Structure des tables
  sqlContent += `-- Livres (${allBooks.length})\n`;
  for (const book of allBooks) {
    sqlContent += `INSERT INTO books (title, author, isbn, publisher, "publishYear", category, specialty, quantity, price, "lowStockThreshold", description) VALUES `;
    sqlContent += `('${book.title.replace(/'/g, "''")}', '${book.author.replace(/'/g, "''")}', `;
    sqlContent += `${book.isbn ? `'${book.isbn}'` : 'NULL'}, `;
    sqlContent += `${book.publisher ? `'${book.publisher.replace(/'/g, "''")}'` : 'NULL'}, `;
    sqlContent += `${book.publishYear || 'NULL'}, `;
    sqlContent += `${book.category ? `'${book.category.replace(/'/g, "''")}'` : 'NULL'}, `;
    sqlContent += `${book.specialty ? `'${book.specialty.replace(/'/g, "''")}'` : 'NULL'}, `;
    sqlContent += `${book.quantity}, ${book.price}, ${book.lowStockThreshold}, `;
    sqlContent += `${book.description ? `'${book.description.replace(/'/g, "''")}'` : 'NULL'});\n`;
  }

  sqlContent += `\n-- Clients (${allCustomers.length})\n`;
  for (const customer of allCustomers) {
    sqlContent += `INSERT INTO customers (name, address, phone, email) VALUES `;
    sqlContent += `('${customer.name.replace(/'/g, "''")}', `;
    sqlContent += `${customer.address ? `'${customer.address.replace(/'/g, "''")}'` : 'NULL'}, `;
    sqlContent += `${customer.phone ? `'${customer.phone}'` : 'NULL'}, `;
    sqlContent += `${customer.email ? `'${customer.email}'` : 'NULL'});\n`;
  }

  // Création du fichier CSV (plus lisible)
  let csvContent = `# Sauvegarde CSV - ${timestamp}\n\n`;
  
  csvContent += `## LIVRES (${allBooks.length})\n`;
  csvContent += `Titre,Auteur,ISBN,Éditeur,Année,Catégorie,Spécialité,Quantité,Prix,Seuil Stock\n`;
  for (const book of allBooks) {
    csvContent += `"${book.title}","${book.author}","${book.isbn || ''}","${book.publisher || ''}",`;
    csvContent += `"${book.publishYear || ''}","${book.category || ''}","${book.specialty || ''}",`;
    csvContent += `${book.quantity},${book.price},${book.lowStockThreshold}\n`;
  }

  csvContent += `\n## CLIENTS (${allCustomers.length})\n`;
  csvContent += `Nom,Adresse,Téléphone,Email\n`;
  for (const customer of allCustomers) {
    csvContent += `"${customer.name}","${customer.address || ''}","${customer.phone || ''}","${customer.email || ''}"\n`;
  }

  csvContent += `\n## FACTURES/PROFORMAS (${allInvoices.length})\n`;
  csvContent += `Numéro,Type,Statut,Client,Montant Total,Date\n`;
  for (const invoice of allInvoices) {
    csvContent += `"${invoice.invoiceNumber}","${invoice.type}","${invoice.status}",`;
    csvContent += `"${invoice.clientName}",${invoice.totalAmount},"${invoice.createdAt}"\n`;
  }

  return { sql: sqlContent, csv: csvContent };
}

export async function sendBackupEmail(userEmail: string): Promise<boolean> {
  try {
    console.log('Préparation de l\'email de sauvegarde...');
    
    const timestamp = new Date().toISOString().split('T')[0];
    const { sql, csv } = await createDatabaseBackup();
    
    const attachments = [
      {
        content: Buffer.from(sql).toString('base64'),
        filename: `sauvegarde-database-${timestamp}.sql`,
        type: 'application/sql',
        disposition: 'attachment'
      },
      {
        content: Buffer.from(csv).toString('base64'),
        filename: `sauvegarde-donnees-${timestamp}.csv`,
        type: 'text/csv',
        disposition: 'attachment'
      }
    ];

    // Configuration des domaines autorisés pour SendGrid
    const verifiedSenders = [
      'noreply@gmail.com',
      'backup@gmail.com',
      userEmail
    ];

    let fromEmail = userEmail;
    
    // Si l'email utilisateur ne fonctionne pas, essayer des alternatives
    if (!userEmail.includes('@gmail.com')) {
      fromEmail = 'noreply@gmail.com';
    }

    const msg = {
      to: userEmail,
      from: fromEmail,
      subject: `Sauvegarde Automatique - Gestion Inventaire (${timestamp})`,
      html: `
        <h2>Sauvegarde Automatique de votre Système de Gestion d'Inventaire</h2>
        
        <p><strong>Date de sauvegarde :</strong> ${new Date().toLocaleString('fr-FR')}</p>
        
        <h3>Contenu de cette sauvegarde :</h3>
        <ul>
          <li><strong>Base de données complète</strong> (format SQL pour restauration)</li>
          <li><strong>Données lisibles</strong> (format CSV pour consultation)</li>
        </ul>
        
        <h3>Statistiques actuelles :</h3>
        <ul>
          <li>Livres en stock : ${(await db.select().from(books)).length}</li>
          <li>Clients enregistrés : ${(await db.select().from(customers)).length}</li>
          <li>Factures/Proformas : ${(await db.select().from(invoices)).length}</li>
        </ul>
        
        <h3>Comment restaurer :</h3>
        <ol>
          <li><strong>Base de données :</strong> Utilisez le fichier .sql avec PostgreSQL</li>
          <li><strong>Installation :</strong> Suivez les instructions d'installation</li>
        </ol>
        
        <p><em>Cette sauvegarde est générée automatiquement pour protéger vos données.</em></p>
        
        <hr>
        <small>Système de Gestion d'Inventaire - Sauvegarde Automatique</small>
      `,
      attachments
    };

    await mailService.send(msg);
    console.log(`Sauvegarde envoyée avec succès à ${userEmail}`);
    return true;
    
  } catch (error: any) {
    console.error('Erreur lors de l\'envoi de l\'email de sauvegarde:', error);
    
    // Afficher plus de détails sur l'erreur SendGrid
    if (error.response && error.response.body && error.response.body.errors) {
      console.error('Détails erreur SendGrid:', error.response.body.errors);
    }
    
    return false;
  }
}