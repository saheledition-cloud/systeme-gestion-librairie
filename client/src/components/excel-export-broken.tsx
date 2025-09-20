import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import * as XLSX from 'xlsx';
import type { Invoice, InvoiceItem } from "@shared/schema";

interface ExcelExportProps {
  data: (Invoice & { items?: InvoiceItem[] })[];
  filename?: string;
  type: 'proforma' | 'invoice';
}

export default function ExcelExport({ data, filename, type }: ExcelExportProps) {
  const exportToExcel = async () => {
    // Récupérer les informations de l'entreprise
    const companyInfo = JSON.parse(localStorage.getItem("company_info") || "{}");
    
    if (data.length === 0) {
      console.warn('Aucune donnée à exporter');
      return;
    }

    // Exporter tous les proformas/factures
    const allData = [];
    
    for (const invoice of data) {
      // Récupérer les informations complètes des livres pour cette facture
      const booksData: Record<number, any> = {};
      if (invoice.items && invoice.items.length > 0) {
        for (const item of invoice.items) {
          try {
            const response = await fetch(`/api/books/${item.bookId}`);
            if (response.ok) {
              const bookData = await response.json();
              booksData[item.bookId] = bookData;
            }
          } catch (error) {
            console.warn(`Could not fetch book data for ID ${item.bookId}`);
          }
        }
      }
    
    // Créer les données du tableau professionnel
    const worksheetData = [];
    
    // En-tête entreprise
    worksheetData.push([companyInfo.name || 'VOTRE ENTREPRISE']);
    worksheetData.push([companyInfo.activity || '']);
    worksheetData.push([companyInfo.address || '']);
    worksheetData.push([`Téléphone : ${companyInfo.phone || ''} ${companyInfo.fax ? 'Fax : ' + companyInfo.fax : ''}`]);
    worksheetData.push([`E-mail : ${companyInfo.email || ''}`]);
    worksheetData.push([]);
    
    // Titre et informations du document
    worksheetData.push([type === 'proforma' ? 'PROFORMA' : 'BON DE LIVRAISON']);
    worksheetData.push([`N° ${invoice.invoiceNumber || ''}`]);
    worksheetData.push([`Date : ${new Date().toLocaleDateString('fr-FR')}`]);
    worksheetData.push([]);
    
    // Informations client
    worksheetData.push(['CLIENT']);
    worksheetData.push([invoice.clientName || '']);
    worksheetData.push([invoice.clientAddress || '']);
    worksheetData.push([invoice.clientPhone || '']);
    worksheetData.push([]);
    
    // En-têtes du tableau avec informations complètes
    worksheetData.push(['ISBN', 'Titre du livre', 'Auteur', 'Éditeur', 'Année', 'Qté', 'Remise', 'Prix Public TTC', 'Montant TTC']);
    
    // Articles du proforma avec informations complètes
    if (invoice.items && invoice.items.length > 0) {
      invoice.items.forEach(item => {
        const discountRate = parseFloat(invoice.discountRate || '0');
        const book = booksData[item.bookId];
        worksheetData.push([
          book?.isbn || '',
          book?.title || `Article ${item.bookId}`,
          book?.author || '',
          book?.publisher || '',
          book?.publishYear || '',
          item.quantity || 0,
          discountRate > 0 ? Math.round(discountRate) + '%' : '',
          parseFloat(item.unitPrice || '0').toFixed(2),
          parseFloat(item.totalPrice || '0').toFixed(2)
        ]);
      });
    }
    
    worksheetData.push([]);
    worksheetData.push(['', '', '', '', '', '', '', 'Total Général TTC :', parseFloat(invoice.totalAmount || '0').toFixed(2) + ' DA']);
    worksheetData.push(['', '', '', '', '', '', '', 'Net à payer TTC :', parseFloat(invoice.totalAmount || '0').toFixed(2) + ' DA']);

    // Créer la feuille de calcul
    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    
    // Créer le workbook et ajouter la feuille
    const wb = XLSX.utils.book_new();
    
    // Ajuster les largeurs de colonnes pour le tableau professionnel complet
    const colWidths = [
      { wch: 18 },  // ISBN
      { wch: 35 },  // Titre du livre
      { wch: 20 },  // Auteur
      { wch: 18 },  // Éditeur
      { wch: 8 },   // Année
      { wch: 6 },   // Qté
      { wch: 10 },  // Remise
      { wch: 12 },  // Prix Public TTC
      { wch: 12 }   // Montant TTC
    ];

    ws['!cols'] = colWidths;

    // Ajouter la feuille au workbook
    XLSX.utils.book_append_sheet(wb, ws, type === 'proforma' ? 'Proforma' : 'Bon de livraison');

    // Exporter le fichier
    const defaultFilename = `${type === 'proforma' ? 'proformas' : 'factures'}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, filename || defaultFilename);
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'draft': return 'Brouillon';
      case 'sent': return 'Envoyé';
      case 'paid': return 'Payé';
      case 'accepted': return 'Accepté';
      case 'cancelled': return 'Annulé';
      default: return status;
    }
  };

  return (
    <Button onClick={exportToExcel} variant="outline" size="sm">
      <Download className="mr-2 h-4 w-4" />
      Exporter Excel
    </Button>
  );
}