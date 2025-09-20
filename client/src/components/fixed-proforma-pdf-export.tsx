import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { formatNumber, formatDate } from "@/lib/utils";
import jsPDF from "jspdf";
import type { Invoice } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";

interface FixedProformaPDFExportProps {
  proforma: Invoice;
}

export default function FixedProformaPDFExport({ proforma }: FixedProformaPDFExportProps) {
  // Récupération des articles du proforma
  const { data: proformaItems, isLoading } = useQuery({
    queryKey: [`/api/invoices/${proforma.id}/items`],
    queryFn: async () => {
      const response = await fetch(`/api/invoices/${proforma.id}/items`);
      if (!response.ok) throw new Error("Failed to fetch proforma items");
      return response.json();
    },
  });

  const generatePDF = async () => {
    try {
      // Vérifier que les données sont chargées
      if (isLoading || !proformaItems) {
        alert('Chargement des données en cours, veuillez patienter...');
        return;
      }

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 10;
      let yPos = 20;
      
      // En-tête
      pdf.setFontSize(20);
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
      pdf.text('INFORMATIONS CLIENT', margin, yPos);
      
      yPos += 8;
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Client : ${proforma.clientName}`, margin, yPos);
      
      if (proforma.clientPhone) {
        yPos += 5;
        pdf.text(`Téléphone : ${proforma.clientPhone}`, margin, yPos);
      }
      
      if (proforma.clientAddress) {
        yPos += 5;
        pdf.text(`Adresse : ${proforma.clientAddress}`, margin, yPos);
      }
      
      if (proforma.clientEmail) {
        yPos += 5;
        pdf.text(`Email : ${proforma.clientEmail}`, margin, yPos);
      }
      
      yPos += 10;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      
      // Tableau des articles
      yPos += 10;
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'bold');
      pdf.text('DÉTAIL DES ARTICLES', margin, yPos);
      
      yPos += 8;
      
      // En-têtes du tableau
      pdf.setFontSize(7);
      pdf.setFont('helvetica', 'bold');
      
      const colX = {
        no: margin,
        isbn: margin + 10,
        title: margin + 30,
        author: margin + 65,
        publisher: margin + 90,
        year: margin + 115,
        specialty: margin + 125,
        type: margin + 145,
        price: margin + 155,
        qty: margin + 170,
        total: margin + 180
      };
      
      pdf.text('N°', colX.no, yPos);
      pdf.text('ISBN', colX.isbn, yPos);
      pdf.text('Titre', colX.title, yPos);
      pdf.text('Auteur', colX.author, yPos);
      pdf.text('Éditeur', colX.publisher, yPos);
      pdf.text('Année', colX.year, yPos);
      pdf.text('Spécialité', colX.specialty, yPos);
      pdf.text('Type', colX.type, yPos);
      pdf.text('Prix', colX.price, yPos);
      pdf.text('Qté', colX.qty, yPos);
      pdf.text('Total', colX.total, yPos);
      
      yPos += 3;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      
      // Articles
      yPos += 5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6);
      
      if (proformaItems && Array.isArray(proformaItems) && proformaItems.length > 0) {
        proformaItems.forEach((item: any, index: number) => {
          if (yPos > 270) {
            pdf.addPage();
            yPos = 20;
            
            // Répéter les en-têtes
            pdf.setFontSize(7);
            pdf.setFont('helvetica', 'bold');
            pdf.text('N°', colX.no, yPos);
            pdf.text('ISBN', colX.isbn, yPos);
            pdf.text('Titre', colX.title, yPos);
            pdf.text('Auteur', colX.author, yPos);
            pdf.text('Éditeur', colX.publisher, yPos);
            pdf.text('Année', colX.year, yPos);
            pdf.text('Spécialité', colX.specialty, yPos);
            pdf.text('Type', colX.type, yPos);
            pdf.text('Prix', colX.price, yPos);
            pdf.text('Qté', colX.qty, yPos);
            pdf.text('Total', colX.total, yPos);
            
            yPos += 3;
            pdf.line(margin, yPos, pageWidth - margin, yPos);
            yPos += 5;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6);
          }
          
          // Données de chaque ligne - priorité aux données directes de l'item puis du book
          const bookData = item.book || item;
          
          pdf.text(`${index + 1}`, colX.no, yPos);
          pdf.text((bookData.isbn || item.isbn || '—').substring(0, 10), colX.isbn, yPos);
          pdf.text((bookData.title || item.title || item.description || 'Article').substring(0, 18), colX.title, yPos);
          pdf.text((bookData.author || item.author || '—').substring(0, 12), colX.author, yPos);
          pdf.text((bookData.publisher || item.publisher || '—').substring(0, 12), colX.publisher, yPos);
          pdf.text(bookData.publishYear ? bookData.publishYear.toString() : (item.publishYear ? item.publishYear.toString() : '—'), colX.year, yPos);
          pdf.text((bookData.specialty || item.specialty || '—').substring(0, 10), colX.specialty, yPos);
          pdf.text((bookData.type || item.type || '—').substring(0, 6), colX.type, yPos);
          pdf.text(`${parseFloat(item.unitPrice || item.price || 0).toFixed(2)}`, colX.price, yPos);
          pdf.text(`${item.quantity || 0}`, colX.qty, yPos);
          pdf.text(`${parseFloat(item.totalPrice || (item.quantity * (item.unitPrice || item.price || 0))).toFixed(2)}`, colX.total, yPos);
          
          yPos += 4;
          
          // Ligne de séparation
          pdf.setDrawColor(220, 220, 220);
          pdf.line(margin, yPos, pageWidth - margin, yPos);
          pdf.setDrawColor(0, 0, 0);
          yPos += 2;
        });
      } else {
        pdf.text('Aucun article trouvé', margin + 50, yPos);
        yPos += 10;
      }
      
      // Totaux financiers
      yPos += 10;
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 10;
      
      const totalsX = pageWidth - 60;
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'bold');
      
      const subtotal = parseFloat(proforma.subtotal || '0');
      const discountAmount = parseFloat(proforma.discountAmount || '0');
      const taxAmount = parseFloat(proforma.taxAmount || '0');
      const total = parseFloat(proforma.totalAmount);
      
      if (subtotal > 0) {
        pdf.text('Sous-total :', totalsX - 30, yPos);
        pdf.text(`${subtotal.toFixed(2)}`, totalsX, yPos);
        yPos += 6;
      }
      
      if (discountAmount > 0) {
        pdf.text('Remise :', totalsX - 30, yPos);
        pdf.text(`-${discountAmount.toFixed(2)}`, totalsX, yPos);
        yPos += 6;
      }
      
      if (taxAmount > 0) {
        pdf.text('TVA :', totalsX - 30, yPos);
        pdf.text(`${taxAmount.toFixed(2)}`, totalsX, yPos);
        yPos += 6;
      }
      
      yPos += 3;
      pdf.line(totalsX - 40, yPos, pageWidth - margin, yPos);
      yPos += 8;
      
      pdf.setFontSize(12);
      pdf.text('TOTAL :', totalsX - 30, yPos);
      pdf.text(`${total.toFixed(2)}`, totalsX, yPos);
      
      // Pied de page
      yPos += 20;
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Document généré le ${new Date().toLocaleDateString('fr-FR')}`, pageWidth / 2, yPos, { align: 'center' });
      
      yPos += 5;
      pdf.setFont('helvetica', 'italic');
      pdf.text('Ce document est un proforma et n\'a pas de valeur fiscale', pageWidth / 2, yPos, { align: 'center' });
      
      if ((proforma as any).validated) {
        yPos += 8;
        pdf.setFont('helvetica', 'bold');
        pdf.text('PROFORMA VALIDÉ', pageWidth / 2, yPos, { align: 'center' });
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