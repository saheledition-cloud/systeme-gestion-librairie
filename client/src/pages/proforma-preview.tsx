import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, CheckCircle, FileDown, Printer, Save, Download, Percent } from "lucide-react";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import SimplePDFExport from "@/components/simple-pdf-export";
import ExcelExport from "@/components/excel-export";
import type { Customer, Book } from "@shared/schema";

interface SelectedBook extends Book {
  selectedQuantity: number;
}

interface ProformaPreviewProps {
  customer: Customer;
  selectedBooks: SelectedBook[];
  discountPercentage: number;
  onBack: () => void;
}

export default function ProformaPreview({ 
  customer, 
  selectedBooks, 
  discountPercentage: initialDiscountPercentage, 
  onBack 
}: ProformaPreviewProps) {
  const [, setLocation] = useLocation();
  const [proformaId, setProformaId] = useState<number | null>(null);
  const [isValidated, setIsValidated] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState(initialDiscountPercentage);
  const [includeTax, setIncludeTax] = useState(false);
  const [taxRate, setTaxRate] = useState(9);
  const { toast } = useToast();

  // Calculs financiers
  const subtotal = selectedBooks.reduce((sum, book) => 
    sum + (parseFloat(book.price) * book.selectedQuantity), 0
  );
  const discountAmount = (subtotal * discountPercentage) / 100;
  const afterDiscount = subtotal - discountAmount;
  const taxAmount = includeTax ? (afterDiscount * taxRate) / 100 : 0;
  const total = afterDiscount + taxAmount;

  const createProformaMutation = useMutation({
    mutationFn: async (proformaData: any) => {
      const response = await apiRequest("POST", "/api/invoices", proformaData);
      return response.json();
    },
    onSuccess: (data) => {
      setProformaId(data.id);
      toast({
        title: "Proforma créé",
        description: "Le proforma a été créé avec succès et le stock a été réservé",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const validateProformaMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("PATCH", `/api/proformas/${id}/validate`);
      return response.json();
    },
    onSuccess: () => {
      setIsValidated(true);
      toast({
        title: "Proforma validé",
        description: "Le proforma a été validé et les livres ont été retirés définitivement du stock",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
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

  const handleSaveProforma = () => {
    const proformaData = {
      type: "proforma",
      customerId: customer.id,
      clientName: customer.name,
      clientAddress: customer.address || null,
      clientPhone: customer.phone || null,
      clientEmail: customer.email || null,
      subtotal: subtotal.toString(),
      discountRate: discountPercentage.toString(),
      discountAmount: discountAmount.toString(),
      taxRate: includeTax ? taxRate.toString() : "0.00",
      taxAmount: taxAmount.toString(),
      totalAmount: total.toString(),
      status: "draft",
      validated: false,
      stockReserved: true,
      items: selectedBooks.map(book => ({
        bookId: book.id,
        quantity: book.selectedQuantity,
        unitPrice: book.price.toString(),
        totalPrice: (parseFloat(book.price) * book.selectedQuantity).toString()
      }))
    };

    createProformaMutation.mutate(proformaData);
  };

  const handleValidateProforma = () => {
    if (proformaId) {
      validateProformaMutation.mutate(proformaId);
    }
  };

  // Création d'un objet proforma fictif pour l'exportation
  const proformaForExport = {
    id: proformaId || 0,
    invoiceNumber: `PRF-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}-001`,
    type: "proforma" as const,
    customerId: customer.id,
    clientName: customer.name,
    clientAddress: customer.address || null,
    clientPhone: customer.phone || null,
    clientEmail: customer.email || null,
    subtotal: subtotal.toFixed(2),
    discountRate: discountPercentage.toFixed(2),
    discountAmount: discountAmount.toFixed(2),
    taxRate: "9.00",
    taxAmount: taxAmount.toFixed(2),
    totalAmount: total.toFixed(2),
    status: "draft" as const,
    validated: isValidated,
    stockReserved: true,
    issueDate: new Date(),
    dueDate: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    items: selectedBooks.map(book => ({
      id: book.id,
      invoiceId: proformaId || 0,
      bookId: book.id,
      quantity: book.selectedQuantity,
      unitPrice: book.price,
      totalPrice: (parseFloat(book.price) * book.selectedQuantity).toFixed(2)
    }))
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <div>
            <h3 className="text-2xl font-bold leading-6 text-gray-900">
              Aperçu du Proforma
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Vérifiez les détails avant de sauvegarder
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {isValidated && (
            <Badge variant="default" className="bg-green-100 text-green-800">
              Validé
            </Badge>
          )}
        </div>
      </div>

      {/* Informations client */}
      <Card>
        <CardHeader>
          <CardTitle>Informations Client</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Nom</p>
              <p className="font-medium">{customer.name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Téléphone</p>
              <p className="font-medium">{customer.phone || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Adresse</p>
              <p className="font-medium">{customer.address || "—"}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Email</p>
              <p className="font-medium">{customer.email || "—"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Livres sélectionnés */}
      <Card>
        <CardHeader>
          <CardTitle>Livres sélectionnés</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">N°</TableHead>
                  <TableHead>ISBN</TableHead>
                  <TableHead>Nom du livre</TableHead>
                  <TableHead>Auteur</TableHead>
                  <TableHead>Maison d'édition</TableHead>
                  <TableHead className="w-20">Année</TableHead>
                  <TableHead className="w-24">Nb exemplaires</TableHead>
                  <TableHead className="w-24">Prix</TableHead>
                  <TableHead className="w-20">Type</TableHead>
                  <TableHead className="w-24">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedBooks.map((book, index) => (
                  <TableRow key={book.id}>
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell className="text-sm">{book.isbn || "—"}</TableCell>
                    <TableCell className="font-medium">{book.title}</TableCell>
                    <TableCell>{book.author || "—"}</TableCell>
                    <TableCell>{book.publisher || "—"}</TableCell>
                    <TableCell>{book.publishYear || "—"}</TableCell>
                    <TableCell className="text-center">{book.selectedQuantity}</TableCell>
                    <TableCell>{formatNumber(parseFloat(book.price))}</TableCell>
                    <TableCell>
                      <Badge variant={book.type === "locale" ? "default" : "secondary"}>
                        {book.type || "—"}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatNumber(parseFloat(book.price) * book.selectedQuantity)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Totaux */}
      <Card>
        <CardHeader>
          <CardTitle>Récapitulatif financier</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between">
              <span>Sous-total:</span>
              <span>{formatNumber(subtotal)}</span>
            </div>
            
            {/* Section remise */}
            <div className="border rounded-lg p-3 bg-blue-50">
              <div className="flex items-center gap-3 mb-2">
                <Percent className="h-4 w-4 text-blue-600" />
                <Label htmlFor="discount" className="text-sm font-medium">Remise (%)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id="discount"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={discountPercentage}
                  onChange={(e) => setDiscountPercentage(parseFloat(e.target.value) || 0)}
                  className="w-24"
                  disabled={proformaId !== null}
                />
                <span className="text-sm text-gray-600">%</span>
                {discountPercentage > 0 && (
                  <span className="text-green-600 font-medium">
                    -{formatNumber(discountAmount)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex justify-between">
              <span>Après remise:</span>
              <span>{formatNumber(afterDiscount)}</span>
            </div>

            {/* Configuration TVA optionnelle */}
            <div className="space-y-3 p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="include-tax"
                  checked={includeTax}
                  onCheckedChange={(checked) => setIncludeTax(checked as boolean)}
                  disabled={proformaId !== null}
                />
                <Label htmlFor="include-tax" className="text-sm font-medium">
                  Inclure la TVA
                </Label>
              </div>
              
              {includeTax && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="tax-rate" className="text-sm">Taux TVA:</Label>
                  <Input
                    id="tax-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxRate}
                    onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                    className="w-20"
                    disabled={proformaId !== null}
                  />
                  <span className="text-sm">%</span>
                </div>
              )}
            </div>

            {includeTax && (
              <div className="flex justify-between">
                <span>TVA ({taxRate}%):</span>
                <span>{formatNumber(taxAmount)}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between text-lg font-bold">
              <span>Total:</span>
              <span>{formatNumber(total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-between items-center">
        {/* Boutons d'export */}
        <div className="flex gap-3">
          <SimplePDFExport
            customer={customer}
            selectedBooks={selectedBooks}
            discountPercentage={discountPercentage}
            includeTax={includeTax}
            taxRate={taxRate}
            type="proforma"
          />
          <ExcelExport
            data={[proformaForExport]}
            filename={`proforma_${customer.name.replace(/[^a-zA-Z0-9]/g, '_')}`}
            type="proforma"
          />
        </div>

        {/* Boutons d'actions */}
        <div className="flex gap-3">
          {!proformaId ? (
            <Button 
              onClick={handleSaveProforma}
              disabled={createProformaMutation.isPending}
              className="flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {createProformaMutation.isPending ? "Sauvegarde..." : "Sauvegarder le proforma"}
            </Button>
          ) : (
            <div className="flex gap-3">
              {!isValidated && (
                <Button 
                  onClick={handleValidateProforma}
                  disabled={validateProformaMutation.isPending}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="h-4 w-4" />
                  {validateProformaMutation.isPending ? "Validation..." : "Valider le proforma"}
                </Button>
              )}
              <Button 
                onClick={() => setLocation("/proformas")}
                variant="outline"
              >
                Voir tous les proformas
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}