import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import type { Customer, Book } from "@shared/schema";

interface SelectedBook extends Book {
  selectedQuantity: number;
}

interface SimplePDFExportProps {
  customer: Customer;
  selectedBooks: SelectedBook[];
  discountPercentage: number;
  includeTax: boolean;
  taxRate: number;
  type: 'proforma' | 'invoice';
}

export default function SimplePDFExport({ 
  customer, 
  selectedBooks, 
  discountPercentage, 
  includeTax, 
  taxRate, 
  type 
}: SimplePDFExportProps) {
  
  const generatePDF = async () => {
    try {
      // Calculs financiers
      const subtotal = selectedBooks.reduce((sum, book) => 
        sum + (parseFloat(book.price) * book.selectedQuantity), 0
      );
      const discountAmount = (subtotal * discountPercentage) / 100;
      const afterDiscount = subtotal - discountAmount;
      const taxAmount = includeTax ? (afterDiscount * taxRate) / 100 : 0;
      const total = afterDiscount + taxAmount;

      const currentDate = new Date().toLocaleDateString('fr-FR');
      const documentNumber = `${type === 'proforma' ? 'PF' : 'BL'}-${Date.now().toString().slice(-6)}`;
      
      // Créer un élément HTML temporaire
      const tempDiv = document.createElement('div');
      tempDiv.style.position = 'absolute';
      tempDiv.style.left = '-9999px';
      tempDiv.style.width = '794px';
      tempDiv.style.backgroundColor = 'white';
      tempDiv.style.padding = '30px';
      tempDiv.style.fontFamily = 'Arial, sans-serif';
      tempDiv.style.fontSize = '12px';
      tempDiv.style.lineHeight = '1.4';

      tempDiv.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #000; padding-bottom: 20px;">
          <h1 style="margin: 0; font-size: 24px; font-weight: bold; color: #000;">
            ${type === 'proforma' ? 'PROFORMA' : 'BON DE LIVRAISON'}
          </h1>
          <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">N° ${documentNumber}</p>
          <p style="margin: 5px 0 0 0; font-size: 14px;">Date : ${currentDate}</p>
        </div>

        <div style="margin-bottom: 30px;">
          <h2 style="margin: 0 0 15px 0; font-size: 16px; font-weight: bold; color: #333;">Informations Client</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-weight: bold; width: 120px;">Nom :</td>
              <td style="padding: 8px 0;">${customer.name}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Téléphone :</td>
              <td style="padding: 8px 0;">${customer.phone || '—'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Adresse :</td>
              <td style="padding: 8px 0;">${customer.address || '—'}</td>
            </tr>
            ${customer.email ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Email :</td>
              <td style="padding: 8px 0;">${customer.email}</td>
            </tr>
            ` : ''}
          </table>
        </div>

        <div style="margin-bottom: 30px;">
          <h2 style="margin: 0 0 15px 0; font-size: 16px; font-weight: bold; color: #333;">Détail des Livres</h2>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #ddd;">
            <thead>
              <tr style="background-color: #f5f5f5;">
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-weight: bold;">N°</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-weight: bold;">ISBN</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-weight: bold;">Titre</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-weight: bold;">Auteur</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold;">Qté</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: right; font-weight: bold;">Prix Unit.</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: right; font-weight: bold;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${selectedBooks.map((book, index) => `
                <tr>
                  <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">${index + 1}</td>
                  <td style="border: 1px solid #ddd; padding: 8px; font-size: 10px;">${book.isbn || '—'}</td>
                  <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">${book.title}</td>
                  <td style="border: 1px solid #ddd; padding: 8px;">${book.author || '—'}</td>
                  <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">${book.selectedQuantity}</td>
                  <td style="border: 1px solid #ddd; padding: 8px; text-align: right;">${formatCurrency(parseFloat(book.price))} DA</td>
                  <td style="border: 1px solid #ddd; padding: 8px; text-align: right; font-weight: bold;">${formatCurrency(parseFloat(book.price) * book.selectedQuantity)} DA</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div style="margin-top: 30px;">
          <table style="width: 100%; max-width: 400px; margin-left: auto;">
            <tr>
              <td style="padding: 8px; font-weight: bold; text-align: right;">Sous-total :</td>
              <td style="padding: 8px; text-align: right; width: 120px;">${formatCurrency(subtotal)} DA</td>
            </tr>
            ${discountPercentage > 0 ? `
            <tr>
              <td style="padding: 8px; font-weight: bold; text-align: right;">Remise (${discountPercentage}%) :</td>
              <td style="padding: 8px; text-align: right; color: #e74c3c;">-${formatCurrency(discountAmount)} DA</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; text-align: right;">Après remise :</td>
              <td style="padding: 8px; text-align: right;">${formatCurrency(afterDiscount)} DA</td>
            </tr>
            ` : ''}
            ${includeTax ? `
            <tr>
              <td style="padding: 8px; font-weight: bold; text-align: right;">TVA (${taxRate}%) :</td>
              <td style="padding: 8px; text-align: right;">${formatCurrency(taxAmount)} DA</td>
            </tr>
            ` : ''}
            <tr style="border-top: 2px solid #000;">
              <td style="padding: 12px 8px; font-weight: bold; font-size: 16px; text-align: right;">TOTAL :</td>
              <td style="padding: 12px 8px; text-align: right; font-weight: bold; font-size: 16px;">${formatCurrency(total)} DA</td>
            </tr>
          </table>
        </div>

        <div style="margin-top: 50px; text-align: center; font-size: 11px; color: #666;">
          <p>Document généré le ${currentDate}</p>
          ${type === 'proforma' ? '<p><em>Ce document est un proforma et n\'a pas de valeur fiscale</em></p>' : ''}
        </div>
      `;

      document.body.appendChild(tempDiv);

      // Générer le PDF avec html2canvas
      const canvas = await html2canvas(tempDiv, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff'
      });

      document.body.removeChild(tempDiv);

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;

      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`${documentNumber}_${customer.name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);

    } catch (error) {
      console.error('Erreur lors de la génération du PDF:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  return (
    <Button onClick={generatePDF} variant="outline">
      <FileText className="h-4 w-4 mr-2" />
      Exporter PDF
    </Button>
  );
}