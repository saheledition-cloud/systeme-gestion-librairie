import { Button } from "@/components/ui/button";
import { FileText, Download } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import type { Invoice, InvoiceItem } from "@shared/schema";

// Fonction pour convertir un nombre en lettres (français)
function convertNumberToWords(num: number): string {
  if (num === 0) return "zéro";
  
  const ones = ["", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf"];
  const teens = ["dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
  const tens = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante-dix", "quatre-vingt", "quatre-vingt-dix"];
  const thousands = ["", "mille", "million", "milliard"];
  
  function convertHundreds(n: number): string {
    let result = "";
    
    if (n >= 100) {
      const hundreds = Math.floor(n / 100);
      if (hundreds === 1) {
        result += "cent";
      } else {
        result += ones[hundreds] + " cent";
      }
      if (n % 100 !== 0) result += " ";
      n %= 100;
    }
    
    if (n >= 20) {
      const tensDigit = Math.floor(n / 10);
      result += tens[tensDigit];
      if (n % 10 !== 0) {
        result += "-" + ones[n % 10];
      }
    } else if (n >= 10) {
      result += teens[n - 10];
    } else if (n > 0) {
      result += ones[n];
    }
    
    return result;
  }
  
  const integerPart = Math.floor(num);
  const decimalPart = Math.round((num - integerPart) * 100);
  
  let result = "";
  let groupIndex = 0;
  let tempNum = integerPart;
  
  while (tempNum > 0) {
    const group = tempNum % 1000;
    if (group !== 0) {
      let groupStr = convertHundreds(group);
      if (groupIndex > 0) {
        groupStr += " " + thousands[groupIndex];
      }
      result = groupStr + (result ? " " + result : "");
    }
    tempNum = Math.floor(tempNum / 1000);
    groupIndex++;
  }
  
  if (decimalPart > 0) {
    result += " et " + convertHundreds(decimalPart) + " centimes";
  }
  
  return result;
}

interface PDFExportProps {
  invoice: Invoice & { items?: InvoiceItem[] };
  type: 'proforma' | 'invoice';
}

export default function PDFExport({ invoice, type }: PDFExportProps) {
  const generatePDF = async () => {
    try {
      // Récupérer les informations de l'entreprise
      const companyInfo = JSON.parse(localStorage.getItem("company_info") || "{}");
      
      // Récupérer les informations complètes des livres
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
      
      // Format de date pour le document
      const currentDate = new Date().toLocaleDateString('fr-FR');
      const documentNumber = invoice.invoiceNumber || `${type === 'proforma' ? 'PF' : 'INV'}-${invoice.id.toString().padStart(4, '0')}`;
      
      // Créer un élément HTML temporaire avec le contenu du document
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = `
        <div style="padding: 30px; font-family: Arial, sans-serif; width: 794px; background: white; font-size: 12px;">
          <!-- En-tête professionnel -->
          <div style="text-align: right; margin-bottom: 10px; font-size: 11px;">
            Page : 1 / 1
          </div>
          
          <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="margin: 0; font-size: 18px; font-weight: bold; text-transform: uppercase;">
              ${type === 'proforma' ? 'PROFORMA' : 'BON DE LIVRAISON'}
            </h1>
            <p style="margin: 5px 0; font-size: 14px; font-weight: bold;">N° ${documentNumber}</p>
            <p style="margin: 5px 0; font-size: 12px;">Date : ${currentDate}</p>
          </div>

          <!-- Informations entreprise et client -->
          <div style="display: flex; justify-content: space-between; margin-bottom: 30px;">
            <div style="width: 48%;">
              <p style="margin: 2px 0; font-weight: bold; font-size: 13px;">${companyInfo.name || 'VOTRE ENTREPRISE'}</p>
              ${companyInfo.activity ? `<p style="margin: 2px 0; font-size: 11px;">${companyInfo.activity}</p>` : ''}
              ${companyInfo.address ? `<p style="margin: 2px 0; font-size: 11px;">${companyInfo.address}</p>` : ''}
              ${companyInfo.phone ? `<p style="margin: 2px 0; font-size: 11px;">Téléphone : ${companyInfo.phone}</p>` : ''}
              ${companyInfo.fax ? `<span style="font-size: 11px;">Fax : ${companyInfo.fax}</span>` : ''}
              ${companyInfo.email ? `<p style="margin: 2px 0; font-size: 11px;">E-mail : ${companyInfo.email}</p>` : ''}
            </div>
            <div style="width: 48%; text-align: left;">
              <p style="margin: 2px 0; font-weight: bold; font-size: 12px;">CLIENT</p>
              <p style="margin: 2px 0; font-weight: bold; font-size: 13px;">${invoice.clientName || 'Client'}</p>
              ${invoice.clientAddress ? `<p style="margin: 2px 0; font-size: 11px;">${invoice.clientAddress}</p>` : ''}
              ${invoice.clientPhone ? `<p style="margin: 2px 0; font-size: 11px;">${invoice.clientPhone}</p>` : ''}
            </div>
          </div>

          <!-- Tableau des articles professionnel -->
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 10px;">
            <thead>
              <tr style="background-color: white;">
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: left; font-weight: bold; width: 100px;">ISBN</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: left; font-weight: bold;">Titre du livre</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: left; font-weight: bold; width: 120px;">Auteur</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: left; font-weight: bold; width: 100px;">Éditeur</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: center; font-weight: bold; width: 50px;">Année</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: center; font-weight: bold; width: 40px;">Qté</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: center; font-weight: bold; width: 60px;">Remise</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: right; font-weight: bold; width: 80px;">Prix TTC</th>
                <th style="border-bottom: 1px solid #000; padding: 6px; text-align: right; font-weight: bold; width: 80px;">Montant TTC</th>
              </tr>
            </thead>
            <tbody>
              ${(invoice.items || []).map(item => {
                const unitPrice = parseFloat(item.unitPrice || '0');
                const quantity = item.quantity || 0;
                const discountRate = parseFloat(invoice.discountRate || '0');
                const totalPrice = parseFloat(item.totalPrice || '0');
                const book = booksData[item.bookId];
                
                return `
                <tr>
                  <td style="border: none; padding: 4px; vertical-align: top; font-size: 9px;">${book?.isbn || ''}</td>
                  <td style="border: none; padding: 4px; vertical-align: top; font-size: 9px;">${book?.title || `Article ${item.bookId}`}</td>
                  <td style="border: none; padding: 4px; vertical-align: top; font-size: 9px;">${book?.author || ''}</td>
                  <td style="border: none; padding: 4px; vertical-align: top; font-size: 9px;">${book?.publisher || ''}</td>
                  <td style="border: none; padding: 4px; text-align: center; vertical-align: top; font-size: 9px;">${book?.publishYear || ''}</td>
                  <td style="border: none; padding: 4px; text-align: center; vertical-align: top;">${quantity}</td>
                  <td style="border: none; padding: 4px; text-align: center; vertical-align: top;">${discountRate > 0 ? Math.round(discountRate) + '%' : ''}</td>
                  <td style="border: none; padding: 4px; text-align: right; vertical-align: top;">${formatCurrency(unitPrice)}</td>
                  <td style="border: none; padding: 4px; text-align: right; vertical-align: top;">${formatCurrency(totalPrice)}</td>
                </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <!-- Totaux professionnels -->
          <div style="margin-top: 20px; text-align: right;">
            <div style="display: inline-block; min-width: 400px;">
              <div style="padding: 15px; border: 1px solid #000;">
                <div style="margin-bottom: 15px; text-align: right; font-size: 14px; font-weight: bold;">
                  Total Général TTC : ${formatCurrency(parseFloat(invoice.totalAmount || '0'))} DA
                </div>
                <div style="text-align: right; font-size: 14px; font-weight: bold;">
                  Net à payer TTC : ${formatCurrency(parseFloat(invoice.totalAmount || '0'))} DA
                </div>
              </div>
            </div>
          </div>

          <!-- Notes -->
          ${invoice.notes ? `
            <div style="margin-top: 30px;">
              <h3 style="color: #333; border-bottom: 1px solid #ddd; padding-bottom: 5px;">Notes:</h3>
              <p style="font-size: 14px; line-height: 1.4;">${invoice.notes}</p>
            </div>
          ` : ''}

          <!-- Section signature professionnelle -->
          <div style="margin-top: 40px;">
            <div style="margin-bottom: 20px; font-size: 11px; line-height: 1.4;">
              <strong>Arrêter la somme du présent ${type === 'proforma' ? 'proforma' : 'bon de livraison'} :</strong><br>
              <span style="text-transform: capitalize;">
                ${convertNumberToWords(parseFloat(invoice.totalAmount || '0'))} Dinars Algériens
              </span>
            </div>
            
            <div style="text-align: right; margin-top: 60px;">
              <div style="display: inline-block; text-align: center; border: 1px solid #000; padding: 20px 40px; min-width: 200px;">
                <div style="font-size: 12px; font-weight: bold; margin-bottom: 40px;">
                  Cachet et signature
                </div>
                <div style="height: 40px;"></div>
              </div>
            </div>
          </div>

          ${type === 'proforma' ? `
            <div style="margin-top: 20px; text-align: center; font-size: 10px; color: #666; font-style: italic;">
              Ce document est un proforma et n'a aucune valeur comptable
            </div>
          ` : ''}
        </div>
      `;

      // Ajouter temporairement à la page (hors de la vue)
      tempDiv.style.position = 'absolute';
      tempDiv.style.left = '-9999px';
      tempDiv.style.top = '0';
      document.body.appendChild(tempDiv);

      // Convertir en canvas
      const canvas = await html2canvas(tempDiv.firstElementChild as HTMLElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff'
      });

      // Supprimer l'élément temporaire
      document.body.removeChild(tempDiv);

      // Créer le PDF
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;
      const imgY = 0;

      pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);

      // Télécharger le PDF
      const filename = `${type}_${invoice.id.toString().padStart(6, '0')}_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(filename);

    } catch (error) {
      console.error('Erreur lors de la génération du PDF:', error);
      alert('Erreur lors de la génération du PDF');
    }
  };

  return (
    <Button
      variant="outline"
      onClick={generatePDF}
      className="flex items-center gap-2"
    >
      <FileText className="h-4 w-4" />
      Exporter PDF
    </Button>
  );
}