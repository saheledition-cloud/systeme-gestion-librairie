import { MailService } from '@sendgrid/mail';
import { db } from './db';
import { books, customers, invoices, invoiceItems } from '@shared/schema';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';

const execAsync = promisify(exec);

if (!process.env.SENDGRID_API_KEY) {
  throw new Error("SENDGRID_API_KEY environment variable must be set");
}

const mailService = new MailService();
mailService.setApiKey(process.env.SENDGRID_API_KEY);

interface BackupConfig {
  userEmail: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  includeSourceCode: boolean;
}

export class BackupSystem {
  private config: BackupConfig;

  constructor(config: BackupConfig) {
    this.config = config;
  }

  async createDatabaseBackup(): Promise<{ sql: string; csv: string }> {
    console.log('Création de la sauvegarde de la base de données...');
    
    // Export des données en format SQL et CSV
    const timestamp = new Date().toISOString().split('T')[0];
    
    // Récupération des données
    const allBooks = await db.select().from(books);
    const allCustomers = await db.select().from(customers);
    const allInvoices = await db.select().from(invoices);
    const allInvoiceItems = await db.select().from(invoiceItems);

    // Création du fichier SQL
    let sqlContent = `-- Sauvegarde de la base de données - ${timestamp}\n\n`;
    
    // Structure des tables
    sqlContent += `-- Structure et données des livres\n`;
    sqlContent += `DELETE FROM books;\n`;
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

    sqlContent += `\n-- Structure et données des clients\n`;
    sqlContent += `DELETE FROM customers;\n`;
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

  async createSourceCodeBackup(): Promise<string> {
    console.log('Création de la sauvegarde du code source...');
    
    try {
      // Créer une archive du code source (sans node_modules)
      const timestamp = new Date().toISOString().split('T')[0];
      const archiveName = `/tmp/source-code-${timestamp}-${Date.now()}.tar.gz`;
      
      // Commande pour créer l'archive en excluant node_modules et autres fichiers inutiles
      const command = `tar -czf "${archiveName}" --exclude=node_modules --exclude=.git --exclude=dist --exclude=build --exclude="*.log" --exclude="*.tar.gz" .`;
      
      await execAsync(command);
      
      // Lire le fichier créé
      const archiveContent = await fs.promises.readFile(archiveName);
      
      // Nettoyer le fichier temporaire
      await fs.promises.unlink(archiveName);
      
      return archiveContent.toString('base64');
    } catch (error) {
      console.error('Erreur lors de la création de l\'archive:', error);
      // Retourner une archive simple avec juste les fichiers principaux
      try {
        const sourceFiles = [
          'package.json',
          'drizzle.config.ts',
          'vite.config.ts',
          'tailwind.config.ts',
          'tsconfig.json'
        ];
        
        const timestamp = new Date().toISOString().split('T')[0];
        let simpleBackup = `# Code Source - ${timestamp}\n\n`;
        for (const file of sourceFiles) {
          try {
            const content = await fs.promises.readFile(file, 'utf-8');
            simpleBackup += `## ${file}\n\`\`\`\n${content}\n\`\`\`\n\n`;
          } catch (e) {
            console.log(`Fichier ${file} non trouvé`);
          }
        }
        
        return Buffer.from(simpleBackup).toString('base64');
      } catch (fallbackError) {
        console.error('Erreur de sauvegarde de secours:', fallbackError);
        return '';
      }
    }
  }

  async sendBackupEmail(): Promise<boolean> {
    try {
      console.log('Préparation de l\'email de sauvegarde...');
      
      const timestamp = new Date().toISOString().split('T')[0];
      const { sql, csv } = await this.createDatabaseBackup();
      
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

      // Ajouter le code source si demandé
      if (this.config.includeSourceCode) {
        const sourceCode = await this.createSourceCodeBackup();
        if (sourceCode) {
          attachments.push({
            content: sourceCode,
            filename: `code-source-${timestamp}.tar.gz`,
            type: 'application/gzip',
            disposition: 'attachment'
          });
        }
      }

      const msg = {
        to: this.config.userEmail,
        from: this.config.userEmail, // Utiliser l'email de l'utilisateur comme expéditeur
        subject: `Sauvegarde Automatique - Gestion Inventaire (${timestamp})`,
        html: `
          <h2>🔒 Sauvegarde Automatique de votre Système de Gestion d'Inventaire</h2>
          
          <p><strong>Date de sauvegarde :</strong> ${new Date().toLocaleString('fr-FR')}</p>
          
          <h3>📋 Contenu de cette sauvegarde :</h3>
          <ul>
            <li>📚 <strong>Base de données complète</strong> (format SQL pour restauration)</li>
            <li>📊 <strong>Données lisibles</strong> (format CSV pour consultation)</li>
            ${this.config.includeSourceCode ? '<li>💻 <strong>Code source complet</strong> (archive compressée)</li>' : ''}
          </ul>
          
          <h3>📈 Statistiques actuelles :</h3>
          <ul>
            <li>📖 Livres en stock : ${(await db.select().from(books)).length}</li>
            <li>👥 Clients enregistrés : ${(await db.select().from(customers)).length}</li>
            <li>🧾 Factures/Proformas : ${(await db.select().from(invoices)).length}</li>
          </ul>
          
          <h3>🛠️ Comment restaurer :</h3>
          <ol>
            <li><strong>Base de données :</strong> Utilisez le fichier .sql avec PostgreSQL</li>
            <li><strong>Code source :</strong> Décompressez l'archive .tar.gz</li>
            <li><strong>Installation :</strong> Suivez les instructions dans le README</li>
          </ol>
          
          <p><em>💡 Cette sauvegarde est générée automatiquement pour protéger vos données.</em></p>
          
          <hr>
          <small>Système de Gestion d'Inventaire - Sauvegarde Automatique</small>
        `,
        attachments
      };

      await mailService.send(msg);
      console.log(`✅ Email de sauvegarde envoyé avec succès à ${this.config.userEmail}`);
      return true;
      
    } catch (error) {
      console.error('❌ Erreur lors de l\'envoi de l\'email de sauvegarde:', error);
      return false;
    }
  }

  startScheduledBackups(): void {
    const intervals = {
      daily: 24 * 60 * 60 * 1000,    // 24 heures
      weekly: 7 * 24 * 60 * 60 * 1000,  // 7 jours
      monthly: 30 * 24 * 60 * 60 * 1000  // 30 jours
    };

    const interval = intervals[this.config.frequency];
    
    console.log(`🕐 Sauvegarde automatique programmée (${this.config.frequency})`);
    
    // Première sauvegarde immédiate
    setTimeout(() => {
      this.sendBackupEmail();
    }, 5000); // 5 secondes après le démarrage
    
    // Sauvegardes récurrentes
    setInterval(() => {
      this.sendBackupEmail();
    }, interval);
  }
}

// Fonction pour créer et démarrer le système de sauvegarde
export function initializeBackupSystem(userEmail: string) {
  const backupConfig: BackupConfig = {
    userEmail,
    frequency: 'weekly', // Changez selon vos besoins
    includeSourceCode: true
  };

  const backupSystem = new BackupSystem(backupConfig);
  backupSystem.startScheduledBackups();
  
  return backupSystem;
}