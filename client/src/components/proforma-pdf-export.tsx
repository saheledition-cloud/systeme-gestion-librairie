import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import type { Invoice } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";

interface ProformaPDFExportProps {
  proforma: Invoice;
}

export default function ProformaPDFExport({ proforma }: ProformaPDFExportProps) {
  // Récupération des détails du proforma avec ses articles
  const { data: proformaDetails } = useQuery({
    queryKey: [`/api/invoices/${proforma.id}`],
    queryFn: async () => {
      const response = await fetch(`/api/invoices/${proforma.id}`);
      if (!response.ok) throw new Error("Failed to fetch proforma details");
      return response.json();
    },
  });

  const generatePDF = async () => {
    try {
      const currentDate = new Date().toLocaleDateString('fr-FR');
      
      // Utiliser directement jsPDF sans html2canvas pour éviter les erreurs
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      // Configuration des polices et marges
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 20;
      let yPosition = 30;
      
      // En-tête
      pdf.setFontSize(24);
      pdf.setFont('helvetica', 'bold');
      pdf.text('PROFORMA', pageWidth / 2, yPosition, { align: 'center' });
      
      yPosition += 15;
      pdf.setFontSize(16);
      pdf.text(`N° ${proforma.invoiceNumber}`, pageWidth / 2, yPosition, { align: 'center' });
      
      yPosition += 10;
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Date : ${formatDate(proforma.issueDate || proforma.createdAt || new Date())}`, pageWidth / 2, yPosition, { align: 'center' });
      
      // Ligne de séparation
      yPosition += 15;
      pdf.line(margin, yPosition, pageWidth - margin, yPosition);
      
      // Informations client
      yPosition += 15;
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Informations Client', margin, yPosition);
      
      yPosition += 10;
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Nom : ${proforma.clientName}`, margin, yPosition);
      
      yPosition += 7;
      if (proforma.clientPhone) {
        pdf.text(`Téléphone : ${proforma.clientPhone}`, margin, yPosition);
        yPosition += 7;
      }
      
      if (proforma.clientAddress) {
        pdf.text(`Adresse : ${proforma.clientAddress}`, margin, yPosition);
        yPosition += 7;
      }
      
      if (proforma.clientEmail) {
        pdf.text(`Email : ${proforma.clientEmail}`, margin, yPosition);
        yPosition += 7;
      }
      
      // Détails des articles
      yPosition += 15;
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Détail des Articles', margin, yPosition);
      
      yPosition += 10;
      
      // Créer un tableau structuré avec toutes les colonnes
      pdf.setFontSize(7);
      pdf.setFont('helvetica', 'bold');
      
      // Définir les positions des colonnes
      const cols = {
        no: margin,
        isbn: margin + 12,
        title: margin + 35,
        author: margin + 75,
        publisher: margin + 105,
        year: margin + 130,
        specialty: margin + 145,
        type: margin + 170,
        price: margin + 185,
        qty: margin + 205,
        total: margin + 220
      };
      
      // En-têtes du tableau
      pdf.text('N°', cols.no, yPosition);
      pdf.text('ISBN', cols.isbn, yPosition);
      pdf.text('Nom du livre', cols.title, yPosition);
      pdf.text('Auteur', cols.author, yPosition);
      pdf.text('Maison d\'édition', cols.publisher, yPosition);
      pdf.text('Année', cols.year, yPosition);
      pdf.text('Spécialité', cols.specialty, yPosition);
      pdf.text('Type', cols.type, yPosition);
      pdf.text('Prix', cols.price, yPosition);
      pdf.text('Qté', cols.qty, yPosition);
      pdf.text('Total', cols.total, yPosition);
      
      yPosition += 3;
      
      // Ligne de séparation avec lignes verticales pour créer un vrai tableau
      pdf.line(margin, yPosition, pageWidth - margin, yPosition);
      
      // Lignes verticales pour séparer les colonnes
      const verticalLines = [cols.isbn, cols.title, cols.author, cols.publisher, cols.year, cols.specialty, cols.type, cols.price, cols.qty, cols.total];
      verticalLines.forEach(x => {
        pdf.line(x - 2, yPosition - 3, x - 2, yPosition + 3);
      });
      
      yPosition += 5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6);
      
      if (proformaDetails?.items && Array.isArray(proformaDetails.items)) {
        proformaDetails.items.forEach((item: any, index: number) => {
          if (yPosition > 250) {
            pdf.addPage();
            yPosition = 30;
            
            // Répéter les en-têtes sur la nouvelle page
            pdf.setFontSize(7);
            pdf.setFont('helvetica', 'bold');
            pdf.text('N°', cols.no, yPosition);
            pdf.text('ISBN', cols.isbn, yPosition);
            pdf.text('Nom du livre', cols.title, yPosition);
            pdf.text('Auteur', cols.author, yPosition);
            pdf.text('Maison d\'édition', cols.publisher, yPosition);
            pdf.text('Année', cols.year, yPosition);
            pdf.text('Spécialité', cols.specialty, yPosition);
            pdf.text('Type', cols.type, yPosition);
            pdf.text('Prix', cols.price, yPosition);
            pdf.text('Qté', cols.qty, yPosition);
            pdf.text('Total', cols.total, yPosition);
            
            yPosition += 3;
            pdf.line(margin, yPosition, pageWidth - margin, yPosition);
            verticalLines.forEach(x => {
              pdf.line(x - 2, yPosition - 3, x - 2, yPosition + 3);
            });
            
            yPosition += 5;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6);
          }
          
          // Données de chaque ligne
          pdf.text(`${index + 1}`, cols.no, yPosition);
          
          const isbn = (item.book?.isbn || '—').substring(0, 12);
          pdf.text(isbn, cols.isbn, yPosition);
          
          const title = (item.book?.title || 'Article').substring(0, 20);
          pdf.text(title, cols.title, yPosition);
          
          const author = (item.book?.author || '—').substring(0, 15);
          pdf.text(author, cols.author, yPosition);
          
          const publisher = (item.book?.publisher || '—').substring(0, 12);
          pdf.text(publisher, cols.publisher, yPosition);
          
          const year = item.book?.publishYear ? item.book.publishYear.toString() : '—';
          pdf.text(year, cols.year, yPosition);
          
          const specialty = (item.book?.specialty || '—').substring(0, 12);
          pdf.text(specialty, cols.specialty, yPosition);
          
          const type = (item.book?.type || '—').substring(0, 8);
          pdf.text(type, cols.type, yPosition);
          
          const price = `${formatCurrency(parseFloat(item.unitPrice))}`;
          pdf.text(price, cols.price, yPosition);
          
          pdf.text(`${item.quantity}`, cols.qty, yPosition);
          
          const total = `${formatCurrency(parseFloat(item.totalPrice))}`;
          pdf.text(total, cols.total, yPosition);
          
          yPosition += 4;
          
          // Ligne horizontale pour séparer chaque article
          pdf.setDrawColor(200, 200, 200);
          pdf.line(margin, yPosition, pageWidth - margin, yPosition);
          pdf.setDrawColor(0, 0, 0);
          
          yPosition += 2;
        });
      } else {
        pdf.text('Détails des articles non disponibles', margin + 20, yPosition);
        yPosition += 10;
      }
      
      // Ligne de séparation
      yPosition += 10;
      pdf.line(margin, yPosition, pageWidth - margin, yPosition);
      
      // Totaux
      yPosition += 15;
      const totalsX = pageWidth - 80;
      
      const subtotal = parseFloat(proforma.subtotal || '0');
      const discountAmount = parseFloat(proforma.discountAmount || '0');
      const taxAmount = parseFloat(proforma.taxAmount || '0');
      const total = parseFloat(proforma.totalAmount);
      
      if (subtotal > 0) {
        pdf.text('Sous-total :', totalsX - 40, yPosition);
        pdf.text(`${formatCurrency(subtotal)} DA`, totalsX, yPosition);
        yPosition += 7;
      }
      
      if (discountAmount > 0) {
        pdf.text('Remise :', totalsX - 40, yPosition);
        pdf.text(`-${formatCurrency(discountAmount)} DA`, totalsX, yPosition);
        yPosition += 7;
      }
      
      if (taxAmount > 0) {
        pdf.text('TVA :', totalsX - 40, yPosition);
        pdf.text(`${formatCurrency(taxAmount)} DA`, totalsX, yPosition);
        yPosition += 7;
      }
      
      // Total final
      yPosition += 5;
      pdf.line(totalsX - 50, yPosition, pageWidth - margin, yPosition);
      yPosition += 10;
      
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('TOTAL :', totalsX - 40, yPosition);
      pdf.text(`${formatCurrency(total)} DA`, totalsX, yPosition);
      
      // Pied de page
      yPosition += 30;
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Document généré le ${currentDate}`, pageWidth / 2, yPosition, { align: 'center' });
      
      yPosition += 5;
      pdf.setFont('helvetica', 'italic');
      pdf.text('Ce document est un proforma et n\'a pas de valeur fiscale', pageWidth / 2, yPosition, { align: 'center' });
      
      if ((proforma as any).validated) {
        yPosition += 10;
        pdf.setFont('helvetica', 'bold');
        pdf.text('PROFORMA VALIDÉ', pageWidth / 2, yPosition, { align: 'center' });
      }
      
      pdf.save(`${proforma.invoiceNumber}_${proforma.clientName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);

    } catch (error) {
      console.error('Erreur lors de la génération du PDF:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  return (
    <Button 
      onClick={generatePDF} 
      variant="ghost" 
      size="sm"
      title="Exporter en PDF"
    >
      <FileText className="h-4 w-4" />
    </Button>
  );
}