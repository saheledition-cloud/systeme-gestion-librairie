import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import * as XLSX from 'xlsx';
import type { Invoice, InvoiceItem } from "@shared/schema";
import { formatNumber } from "@/lib/utils";

interface ExcelExportProps {
  data: (Invoice & { items?: InvoiceItem[] })[];
  filename?: string;
  type: 'proforma' | 'invoice';
}

export default function ExcelExport({ data, filename, type }: ExcelExportProps) {
  const exportToExcel = async () => {
    if (data.length === 0) {
      console.warn('Aucune donnée à exporter');
      return;
    }

    const companyInfo = JSON.parse(localStorage.getItem("company_info") || "{}");
    
    // Créer un tableau pour tous les proformas/factures
    const allInvoicesData = [];
    
    // En-tête avec les colonnes demandées
    allInvoicesData.push([
      'N°',
      'ISBN', 
      'Titre', 
      'Auteur', 
      'Éditeur', 
      'Année', 
      'Spécialité',
      'Type Livre',
      'Prix Unitaire',
      'Quantité', 
      'Total'
    ]);

    // Traiter chaque facture/proforma
    let sequentialNumber = 1;
    
    for (const invoice of data) {
      // Récupérer les articles pour ce proforma/facture
      let items = invoice.items || [];
      
      if (items.length === 0) {
        try {
          const response = await fetch(`/api/invoices/${invoice.id}/items`);
          if (response.ok) {
            items = await response.json();
          }
        } catch (error) {
          console.warn(`Erreur lors de la récupération des articles pour ${invoice.invoiceNumber}:`, error);
        }
      }
      
      if (items && items.length > 0) {
        // Récupérer les informations des livres pour cette facture
        const booksData: Record<number, any> = {};
        for (const item of items) {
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

        // Ajouter chaque ligne d'article avec les colonnes demandées
        items.forEach((item: any, index: number) => {
          const book = booksData[item.bookId] || {};
          allInvoicesData.push([
            sequentialNumber++,
            book.isbn || '',
            book.title || `Article ${item.bookId}`,
            book.author || '',
            book.publisher || '',
            book.publishYear || '',
            book.specialty || '',
            book.type || '',
            Math.round(parseFloat(item.unitPrice || '0')),
            item.quantity || 0,
            Math.round(parseFloat(item.totalPrice || '0'))
          ]);
        });
      } else {
        // Si pas d'articles, ajouter une ligne vide pour le document
        allInvoicesData.push([
          sequentialNumber++,
          '', // ISBN vide
          'Aucun article', // Titre
          '', // Auteur
          '', // Éditeur
          '', // Année
          '', // Spécialité
          '', // Type
          0, // Prix unitaire
          0, // Quantité
          0 // Total ligne
        ]);
      }
    }

    // Créer la feuille de calcul
    const ws = XLSX.utils.aoa_to_sheet(allInvoicesData);
    
    // Ajuster les largeurs de colonnes
    const colWidths = [
      { wch: 12 }, // N° Document
      { wch: 10 }, // Type
      { wch: 12 }, // Date
      { wch: 25 }, // Client
      { wch: 30 }, // Adresse Client
      { wch: 15 }, // Téléphone Client
      { wch: 12 }, // Statut
      { wch: 18 }, // ISBN
      { wch: 35 }, // Titre du livre
      { wch: 20 }, // Auteur
      { wch: 18 }, // Éditeur
      { wch: 8 },  // Année
      { wch: 8 },  // Quantité
      { wch: 12 }, // Prix Unitaire
      { wch: 12 }, // Total Ligne
      { wch: 10 }, // Remise
      { wch: 12 }  // Total Document
    ];
    
    ws['!cols'] = colWidths;

    // Créer le workbook et ajouter la feuille
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, type === 'proforma' ? 'Proformas' : 'Factures');
    
    // Télécharger le fichier
    const finalFilename = filename || `${type}s_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, finalFilename);
  };

  return (
    <Button variant="outline" onClick={exportToExcel}>
      <Download className="mr-2 h-4 w-4" />
      Exporter Excel
    </Button>
  );
}