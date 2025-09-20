import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, FileText, Eye, Edit, Trash2, CheckCircle, X, Download } from "lucide-react";
import ExcelExport from "@/components/excel-export";
import OptimizedPDFExport from "@/components/optimized-pdf-export";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import type { Invoice } from "@shared/schema";

export default function Proformas() {
  const [, setLocation] = useLocation();
  const [filters, setFilters] = useState({ search: "", status: "" });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: proformas, isLoading } = useQuery<Invoice[]>({
    queryKey: ["/api/proformas", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append("type", "proforma");
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      
      const response = await fetch(`/api/invoices?${params}`);
      if (!response.ok) throw new Error("Failed to fetch proformas");
      return response.json();
    },
  });

  const validateProformaMutation = useMutation({
    mutationFn: async (proformaId: number) => {
      const response = await apiRequest("PATCH", `/api/proformas/${proformaId}/validate`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Proforma validé",
        description: "Le proforma a été validé et les livres ont été retirés définitivement du stock",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/proformas"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const cancelProformaMutation = useMutation({
    mutationFn: async (proformaId: number) => {
      const response = await apiRequest("PATCH", `/api/proformas/${proformaId}/cancel`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Proforma annulé",
        description: "Le proforma a été annulé et le stock a été restauré",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/proformas"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteProformaMutation = useMutation({
    mutationFn: async (proformaId: number) => {
      const response = await apiRequest("DELETE", `/api/invoices/${proformaId}`);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Proforma supprimé",
        description: "Le proforma annulé a été supprimé définitivement",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/proformas"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusVariant = (status: string, validated?: boolean) => {
    if (validated) return 'default';
    switch (status) {
      case 'accepted': return 'default';
      case 'sent': return 'secondary';
      case 'draft': return 'outline';
      case 'cancelled': return 'destructive';
      case 'validated': return 'default';
      default: return 'outline';
    }
  };

  const getStatusText = (status: string, validated?: boolean) => {
    if (validated) return 'Validé';
    switch (status) {
      case 'accepted': return 'Acceptée';
      case 'sent': return 'Envoyée';
      case 'draft': return 'Brouillon';
      case 'cancelled': return 'Annulée';
      default: return status;
    }
  };

  // Mutation pour changer le statut
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const response = await apiRequest("PATCH", `/api/invoices/${id}`, { status });
      if (!response.ok) throw new Error("Erreur lors de la mise à jour du statut");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Statut mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/proformas"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCancelProforma = (id: number) => {
    if (window.confirm("Êtes-vous sûr de vouloir annuler ce proforma ? Le stock sera restauré.")) {
      updateStatusMutation.mutate({ id, status: 'cancelled' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h3 className="text-2xl font-bold leading-6 text-gray-900">Proformas</h3>
          <p className="mt-2 text-sm text-gray-700">Gérez vos devis et proformas</p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none flex gap-2">
          <Button 
            variant="outline"
            onClick={async () => {
              try {
                if (!proformas || proformas.length === 0) {
                  alert('Aucun proforma à exporter en PDF');
                  return;
                }

                // Import dynamique de jsPDF
                const { default: jsPDF } = await import('jspdf');
                
                const pdf = new jsPDF('p', 'mm', 'a4');
                const pageWidth = pdf.internal.pageSize.getWidth();
                const margin = 10;
                let yPos = 20;

                // Titre
                pdf.setFontSize(16);
                pdf.setFont('helvetica', 'bold');
                pdf.text('LISTE DES PROFORMAS', pageWidth / 2, yPos, { align: 'center' });
                
                yPos += 10;
                pdf.setFontSize(10);
                pdf.setFont('helvetica', 'normal');
                pdf.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, pageWidth / 2, yPos, { align: 'center' });
                
                yPos += 15;
                
                // En-têtes du tableau
                pdf.setFontSize(8);
                pdf.setFont('helvetica', 'bold');
                pdf.text('N° Proforma', margin, yPos);
                pdf.text('Client', margin + 40, yPos);
                pdf.text('Date', margin + 90, yPos);
                pdf.text('Montant', margin + 120, yPos);
                pdf.text('Statut', margin + 150, yPos);
                
                yPos += 5;
                pdf.line(margin, yPos, pageWidth - margin, yPos);
                yPos += 5;
                
                // Données des proformas
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(7);
                
                for (const proforma of proformas) {
                  if (yPos > 270) {
                    pdf.addPage();
                    yPos = 20;
                    
                    // Répéter les en-têtes
                    pdf.setFontSize(8);
                    pdf.setFont('helvetica', 'bold');
                    pdf.text('N° Proforma', margin, yPos);
                    pdf.text('Client', margin + 40, yPos);
                    pdf.text('Date', margin + 90, yPos);
                    pdf.text('Montant', margin + 120, yPos);
                    pdf.text('Statut', margin + 150, yPos);
                    
                    yPos += 5;
                    pdf.line(margin, yPos, pageWidth - margin, yPos);
                    yPos += 5;
                    pdf.setFont('helvetica', 'normal');
                    pdf.setFontSize(7);
                  }
                  
                  pdf.text(proforma.invoiceNumber || '', margin, yPos);
                  pdf.text((proforma.clientName || '').substring(0, 25), margin + 40, yPos);
                  pdf.text(new Date(proforma.createdAt || Date.now()).toLocaleDateString('fr-FR'), margin + 90, yPos);
                  pdf.text(parseFloat(proforma.totalAmount).toFixed(2), margin + 120, yPos);
                  pdf.text(proforma.status || '', margin + 150, yPos);
                  
                  yPos += 4;
                }
                
                // Pied de page
                yPos += 10;
                pdf.setFontSize(8);
                pdf.setFont('helvetica', 'italic');
                pdf.text('Document généré automatiquement', pageWidth / 2, yPos, { align: 'center' });
                
                pdf.save(`liste_proformas_${new Date().toISOString().split('T')[0]}.pdf`);

              } catch (error) {
                console.error('Erreur export PDF:', error);
                alert('Erreur lors de l\'export PDF');
              }
            }}
          >
            <FileText className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
          <Button 
            variant="outline"
            onClick={async () => {
              try {
                if (!proformas || proformas.length === 0) {
                  alert('Aucun proforma à exporter');
                  return;
                }

                const proformasWithItems = await Promise.all(
                  proformas.map(async (proforma) => {
                    try {
                      const response = await fetch(`/api/invoices/${proforma.id}/items`);
                      const items = response.ok ? await response.json() : [];
                      return { ...proforma, items };
                    } catch (error) {
                      console.warn(`Erreur récupération items pour proforma ${proforma.id}:`, error);
                      return { ...proforma, items: [] };
                    }
                  })
                );

                // Import dynamique et export Excel direct
                const XLSX = await import('xlsx');
                
                const allData: any[] = [];
                
                // En-tête Excel
                allData.push([
                  'N° Proforma', 'Client', 'Date', 'Statut',
                  'ISBN', 'Titre', 'Auteur', 'Éditeur', 'Année', 'Spécialité', 'Type',
                  'Prix Unitaire', 'Quantité', 'Total'
                ]);

                // Récupérer les données des livres pour tous les items
                for (const proforma of proformasWithItems) {
                  if (proforma.items && proforma.items.length > 0) {
                    for (const item of proforma.items) {
                      let bookData: any = {};
                      try {
                        const bookResponse = await fetch(`/api/books/${item.bookId}`);
                        if (bookResponse.ok) {
                          bookData = await bookResponse.json();
                        }
                      } catch (error) {
                        console.warn(`Erreur récupération livre ${item.bookId}`);
                      }

                      allData.push([
                        proforma.invoiceNumber || '',
                        proforma.clientName || '',
                        new Date(proforma.createdAt || Date.now()).toLocaleDateString('fr-FR'),
                        proforma.status || '',
                        bookData.isbn || '',
                        bookData.title || `Article ${item.bookId}`,
                        bookData.author || '',
                        bookData.publisher || '',
                        bookData.publishYear || '',
                        bookData.specialty || '',
                        bookData.type || '',
                        parseFloat(item.unitPrice || '0').toFixed(2).replace('.', ','),
                        item.quantity || 0,
                        parseFloat(item.totalPrice || '0').toFixed(2).replace('.', ',')
                      ]);
                    }
                  } else {
                    allData.push([
                      proforma.invoiceNumber || '',
                      proforma.clientName || '',
                      new Date(proforma.createdAt || Date.now()).toLocaleDateString('fr-FR'),
                      proforma.status || '',
                      '', 'Aucun article', '', '', '', '', '',
                      '0,00', 0, '0,00'
                    ]);
                  }
                }

                // Créer et télécharger le fichier Excel
                const ws = XLSX.utils.aoa_to_sheet(allData);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Proformas');
                XLSX.writeFile(wb, `proformas_${new Date().toISOString().split('T')[0]}.xlsx`);

              } catch (error) {
                console.error('Erreur export Excel:', error);
                alert('Erreur lors de l\'export Excel');
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Export Excel
          </Button>
          <Button 
            variant="outline"
            onClick={() => setLocation("/customer-book-selector")}
          >
            <Plus className="mr-2 h-4 w-4" />
            Client + Livres
          </Button>
          <Button onClick={() => setLocation("/proformas/new")}>
            <Plus className="mr-2 h-4 w-4" />
            Nouveau proforma
          </Button>
        </div>
      </div>

      {/* Search and Filter Controls */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-1">
                Rechercher
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  id="search"
                  placeholder="Numéro, client..."
                  className="pl-10"
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                />
              </div>
            </div>
            
            <div>
              <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
                Statut
              </label>
              <Select onValueChange={(value) => setFilters(prev => ({ ...prev, status: value === "all" ? "" : value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les statuts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  <SelectItem value="draft">Brouillon</SelectItem>
                  <SelectItem value="sent">Envoyé</SelectItem>
                  <SelectItem value="accepted">Accepté</SelectItem>
                  <SelectItem value="cancelled">Annulé</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Proformas Table */}
      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-200 rounded animate-pulse" />
              ))}
            </div>
          ) : !proformas?.length ? (
            <div className="text-center py-12">
              <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun proforma trouvé</h3>
              <p className="text-gray-500 mb-6">Commencez par créer votre premier proforma.</p>
              <Button onClick={() => setLocation("/proformas/new")}>
                Créer un proforma
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Numéro</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Date d'émission</TableHead>
                    <TableHead>Validité jusqu'au</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="w-[150px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proformas.map((proforma) => (
                    <TableRow key={proforma.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{proforma.invoiceNumber}</TableCell>
                      <TableCell>{proforma.clientName}</TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {formatDate(proforma.issueDate || proforma.createdAt || new Date())}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {proforma.dueDate ? formatDate(proforma.dueDate) : "—"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatNumber(parseFloat(proforma.totalAmount))}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(proforma.status, (proforma as any).validated)}>
                          {getStatusText(proforma.status, (proforma as any).validated)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setLocation(`/proformas/${proforma.id}`)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <OptimizedPDFExport proforma={proforma} />
                          <ExcelExport 
                            data={[proforma]} 
                            type="proforma" 
                            filename={`proforma_${proforma.id}_${new Date().toISOString().split('T')[0]}.xlsx`}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setLocation(`/proformas/edit/${proforma.id}`)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          {proforma.status !== 'cancelled' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => cancelProformaMutation.mutate(proforma.id)}
                              title="Annuler le proforma et restaurer le stock (même si validé)"
                              disabled={cancelProformaMutation.isPending}
                            >
                              <X className="h-4 w-4 text-red-600" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (window.confirm("Êtes-vous sûr de vouloir supprimer définitivement ce proforma annulé ?")) {
                                  deleteProformaMutation.mutate(proforma.id);
                                }
                              }}
                              title="Supprimer définitivement le proforma annulé"
                              disabled={deleteProformaMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4 text-red-800" />
                            </Button>
                          )}
                          {!(proforma as any).validated && proforma.status !== 'cancelled' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => validateProformaMutation.mutate(proforma.id)}
                              title="Valider le proforma (retire définitivement du stock)"
                              disabled={validateProformaMutation.isPending}
                              className="text-green-600 hover:text-green-700"
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                          )}
                          {proforma.status === 'accepted' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setLocation(`/invoices/new?from_proforma=${proforma.id}`)}
                              title="Convertir en facture"
                            >
                              <FileText className="h-4 w-4 text-blue-600" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}