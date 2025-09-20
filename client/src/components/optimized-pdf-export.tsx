import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { formatNumber, formatDate } from "@/lib/utils";
import jsPDF from "jspdf";
import type { Invoice } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";

interface OptimizedPDFExportProps {
  proforma: Invoice;
}

export default function OptimizedPDFExport({ proforma }: OptimizedPDFExportProps) {
  const { data: proformaItems, isLoading, error } = useQuery({
    queryKey: [`/api/invoices/${proforma.id}/items`],
    queryFn: async () => {
      const response = await fetch(`/api/invoices/${proforma.id}/items`);
      if (!response.ok) throw new Error("Failed to fetch proforma items");
      return response.json();
    },
    retry: 2,
    retryDelay: 1000,
  });

  const generatePDF = async () => {
    try {
      if (isLoading) {
        alert('Chargement des données en cours, veuillez patienter...');
        return;
      }

      if (error) {
        alert('Erreur lors du chargement des données. Veuillez réessayer.');
        return;
      }

      if (!proformaItems || !Array.isArray(proformaItems)) {
        alert('Aucune donnée disponible pour générer le PDF.');
        return;
      }

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 15;
      let yPos = 20;
      
      // En-tête principal
      pdf.setFontSize(22);
      pdf.setFont('helvetica', 'bold');
      pdf.text('PROFORMA', pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 10;
      pdf.setFontSize(14);
      pdf.text(`N° ${proforma.invoiceNumber}`, pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Date : ${formatDate(proforma.issueDate || proforma.createdAt || new Date())}`, pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 15;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      
      // Informations client
      yPos += 10;
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'bold');
      pdf.text('CLIENT', margin, yPos);
      
      yPos += 8;
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Nom : ${proforma.clientName}`, margin, yPos);
      
      if (proforma.clientPhone) {
        yPos += 6;
        pdf.text(`Téléphone : ${proforma.clientPhone}`, margin, yPos);
      }
      
      if (proforma.clientAddress) {
        yPos += 6;
        pdf.text(`Adresse : ${proforma.clientAddress}`, margin, yPos);
      }
      
      if (proforma.clientEmail) {
        yPos += 6;
        pdf.text(`Email : ${proforma.clientEmail}`, margin, yPos);
      }
      
      yPos += 10;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      
      // Articles
      yPos += 10;
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'bold');
      pdf.text('ARTICLES', margin, yPos);
      
      yPos += 8;
      
      // En-têtes simplifiés
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'bold');
      
      pdf.text('N°', margin, yPos);
      pdf.text('Titre', margin + 15, yPos);
      pdf.text('Auteur', margin + 80, yPos);
      pdf.text('Prix', margin + 120, yPos);
      pdf.text('Qté', margin + 140, yPos);
      pdf.text('Total', margin + 160, yPos);
      
      yPos += 5;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 5;
      
      // Lignes d'articles optimisées
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      
      let totalCalculated = 0;
      
      if (proformaItems.length > 0) {
        for (let index = 0; index < proformaItems.length; index++) {
          const item = proformaItems[index];
          
          if (yPos > 260) {
            pdf.addPage();
            yPos = 20;
            
            // Réajouter les en-têtes sur la nouvelle page
            pdf.setFontSize(9);
            pdf.setFont('helvetica', 'bold');
            pdf.text('N°', margin, yPos);
            pdf.text('Titre', margin + 15, yPos);
            pdf.text('Auteur', margin + 80, yPos);
            pdf.text('Prix', margin + 120, yPos);
            pdf.text('Qté', margin + 140, yPos);
            pdf.text('Total', margin + 160, yPos);
            yPos += 5;
            pdf.line(margin, yPos, pageWidth - margin, yPos);
            yPos += 5;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8);
          }
          
          // Récupération sécurisée des données
          const bookData = item.book || {};
          const lineNumber = (index + 1).toString();
          const title = String(bookData.title || item.title || 'Sans titre').substring(0, 35);
          const author = String(bookData.author || item.author || '-').substring(0, 25);
          const unitPrice = Math.max(0, parseFloat(String(item.unitPrice || bookData.price || 0)));
          const quantity = Math.max(0, parseInt(String(item.quantity || 1)));
          const lineTotal = unitPrice * quantity;
          
          totalCalculated += lineTotal;
          
          pdf.text(lineNumber, margin, yPos);
          pdf.text(title, margin + 15, yPos);
          pdf.text(author, margin + 80, yPos);
          pdf.text(formatNumber(unitPrice), margin + 120, yPos);
          pdf.text(quantity.toString(), margin + 140, yPos);
          pdf.text(formatNumber(lineTotal), margin + 160, yPos);
          
          yPos += 5;
        }
      } else {
        pdf.setFontSize(10);
        pdf.text('Aucun article dans ce proforma.', margin, yPos);
        yPos += 10;
      }
      
      // Totaux
      yPos += 10;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 10;
      
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'bold');
      
      const subtotal = parseFloat(String(proforma.subtotal || proforma.totalAmount || '0'));
      const taxAmount = parseFloat(String(proforma.taxAmount || '0'));
      const discountAmount = parseFloat(String(proforma.discountAmount || '0'));
      const totalAmount = parseFloat(String(proforma.totalAmount || '0'));
      
      pdf.text(`Sous-total HT: ${formatNumber(subtotal)}`, pageWidth - 70, yPos);
      yPos += 7;
      
      if (discountAmount > 0) {
        pdf.text(`Remise: ${formatNumber(discountAmount)}`, pageWidth - 70, yPos);
        yPos += 7;
      }
      
      if (taxAmount > 0) {
        pdf.text(`TVA: ${formatNumber(taxAmount)}`, pageWidth - 70, yPos);
        yPos += 7;
      }
      
      pdf.setFontSize(13);
      pdf.text(`TOTAL TTC: ${formatNumber(totalAmount)}`, pageWidth - 70, yPos);
      
      // Pied de page
      yPos += 20;
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'normal');
      pdf.text('Merci de votre confiance', pageWidth / 2, yPos, { align: 'center' });
      
      // Téléchargement
      pdf.save(`proforma-${proforma.invoiceNumber}.pdf`);
      
    } catch (error) {
      console.error('Erreur PDF:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  return (
    <Button 
      onClick={generatePDF} 
      variant="outline" 
      size="sm"
      disabled={isLoading || !proformaItems}
    >
      <FileText className="h-4 w-4 mr-2" />
      {isLoading ? 'Chargement...' : 'PDF Optimisé'}
    </Button>
  );
}