import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Search, User, BookOpen, X, FileText, Download, Save, Printer } from "lucide-react";
import ProformaPreview from "@/pages/proforma-preview";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Book, Customer } from "@shared/schema";

interface SelectedBook extends Book {
  selectedQuantity: number;
}

export default function CustomerBookSelector() {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [publisherFilter, setPublisherFilter] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedBooks, setSelectedBooks] = useState<Map<number, SelectedBook>>(new Map());
  const [showProformaPreview, setShowProformaPreview] = useState(false);
  const [discountPercentage, setDiscountPercentage] = useState(0);
  const [showPreviewPage, setShowPreviewPage] = useState(false);
  const { toast } = useToast();

  const { data: customers = [], isLoading: customersLoading } = useQuery({
    queryKey: ["/api/customers"],
  });

  const { data: books = [], isLoading: booksLoading } = useQuery({
    queryKey: ["/api/books"],
  });

  const handleCustomerSelect = (customer: Customer) => {
    setSelectedCustomer(customer);
  };

  const handleRemoveCustomer = () => {
    setSelectedCustomer(null);
  };

  const handleBookSelect = (book: Book, checked: boolean) => {
    const newSelected = new Map(selectedBooks);
    if (checked) {
      newSelected.set(book.id, { ...book, selectedQuantity: 1 });
    } else {
      newSelected.delete(book.id);
    }
    setSelectedBooks(newSelected);
  };

  const handleQuantityChange = (bookId: number, quantity: number) => {
    if (quantity <= 0) return;
    
    const newSelected = new Map(selectedBooks);
    const book = newSelected.get(bookId);
    if (book) {
      // Vérifier que la quantité ne dépasse pas le stock disponible
      if (quantity > book.quantity) {
        toast({
          title: "Stock insuffisant",
          description: `Seulement ${book.quantity} exemplaire(s) disponible(s) pour "${book.title}"`,
          variant: "destructive",
        });
        return;
      }
      
      book.selectedQuantity = quantity;
      setSelectedBooks(newSelected);
    }
  };

  const createProformaWithSelection = () => {
    if (!selectedCustomer) {
      toast({
        title: "Client requis",
        description: "Veuillez d'abord sélectionner un client",
        variant: "destructive",
      });
      return;
    }

    if (selectedBooks.size === 0) {
      toast({
        title: "Livres requis",
        description: "Veuillez sélectionner au moins un livre",
        variant: "destructive",
      });
      return;
    }

    setShowPreviewPage(true);
  };



  const totalValue = Array.from(selectedBooks.values()).reduce(
    (sum, book) => sum + parseFloat(book.price) * book.selectedQuantity,
    0
  );

  const uniquePublishers = Array.from(
    new Set((books as Book[]).map((book: Book) => book.publisher).filter(Boolean))
  );

  const filteredBooks = (books as Book[]).filter((book: Book) => {
    const matchesSearch = book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         book.author.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPublisher = !publisherFilter || publisherFilter === "all" || book.publisher === publisherFilter;
    return matchesSearch && matchesPublisher;
  });

  // Calculs pour l'aperçu du proforma
  const subtotal = totalValue;
  const discountAmount = 0;
  const discountedSubtotal = subtotal - discountAmount;
  const taxAmount = discountedSubtotal * 0.09;
  const totalAmount = discountedSubtotal + taxAmount;

  // Si on est en mode prévisualisation, afficher la page de prévisualisation
  if (showPreviewPage && selectedCustomer) {
    return (
      <ProformaPreview
        customer={selectedCustomer}
        selectedBooks={Array.from(selectedBooks.values())}
        discountPercentage={discountPercentage}
        onBack={() => setShowPreviewPage(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => setLocation("/proformas")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Créer Proforma</h1>
            <p className="text-gray-600">Sélectionnez un client puis les livres pour le proforma</p>
          </div>
        </div>
        <Button 
          onClick={createProformaWithSelection}
          disabled={!selectedCustomer || selectedBooks.size === 0}
        >
          <Plus className="h-4 w-4 mr-2" />
          Aperçu proforma
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Sélection Client */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Sélectionner Client
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {customersLoading ? (
                <div className="animate-pulse space-y-2">
                  <div className="h-12 bg-gray-200 rounded"></div>
                  <div className="h-12 bg-gray-200 rounded"></div>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {(customers as Customer[]).map((customer: Customer) => (
                    <div
                      key={customer.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        selectedCustomer?.id === customer.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => handleCustomerSelect(customer)}
                    >
                      <div className="font-medium">{customer.name}</div>
                      <div className="text-sm text-gray-600">{customer.phone}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sélection Livres */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Sélectionner Livres
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filtres */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Rechercher par titre ou auteur..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                
                <Select value={publisherFilter} onValueChange={setPublisherFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Maison d'édition" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les maisons</SelectItem>
                    {uniquePublishers.map((publisher) => (
                      <SelectItem key={publisher} value={publisher || "unknown"}>
                        {publisher || "Non spécifié"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {booksLoading ? (
                <div className="animate-pulse space-y-2">
                  <div className="h-16 bg-gray-200 rounded"></div>
                  <div className="h-16 bg-gray-200 rounded"></div>
                  <div className="h-16 bg-gray-200 rounded"></div>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">Sélect.</TableHead>
                        <TableHead>Livre</TableHead>
                        <TableHead className="w-20">Qté</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredBooks.map((book: Book) => {
                        const selectedBook = selectedBooks.get(book.id);
                        const isSelected = !!selectedBook;
                        return (
                          <TableRow key={book.id}>
                            <TableCell>
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(checked) => handleBookSelect(book, !!checked)}
                              />
                            </TableCell>
                            <TableCell>
                              <div>
                                <div className="font-medium text-sm">{book.title}</div>
                                <div className="text-xs text-gray-500">{book.author}</div>
                                <div className="text-xs font-medium text-green-600">
                                  {formatCurrency(parseFloat(book.price))} DA
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {isSelected && (
                                <Input
                                  type="number"
                                  min="1"
                                  value={selectedBook.selectedQuantity}
                                  onChange={(e) => handleQuantityChange(book.id, parseInt(e.target.value) || 1)}
                                  className="w-16 h-8"
                                />
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Résumé */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Résumé</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedCustomer && (
                <div>
                  <h4 className="font-medium">Client sélectionné:</h4>
                  <div className="relative p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveCustomer}
                      className="absolute top-1 right-1 p-1 h-6 w-6"
                      title="Supprimer le client"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <div className="font-medium pr-6">{selectedCustomer.name}</div>
                    {selectedCustomer.phone && (
                      <div className="text-sm text-gray-600">{selectedCustomer.phone}</div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-medium">Livres ({selectedBooks.size})</h4>
                {selectedBooks.size === 0 ? (
                  <p className="text-gray-500 text-sm">Aucun livre sélectionné</p>
                ) : (
                  <>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {Array.from(selectedBooks.values()).map((book) => (
                        <div key={book.id} className="p-2 bg-gray-50 rounded text-sm">
                          <div className="font-medium truncate">{book.title}</div>
                          <div className="text-gray-600">
                            {book.selectedQuantity} x {formatCurrency(parseFloat(book.price))} DA
                          </div>
                        </div>
                      ))}
                    </div>
                    <hr className="my-3" />
                    <div>
                      <div className="flex justify-between font-bold">
                        <span>Total HT:</span>
                        <span>{formatCurrency(totalValue)} DA</span>
                      </div>
                      <div className="flex justify-between text-sm text-gray-600">
                        <span>TVA (9%):</span>
                        <span>{formatCurrency(totalValue * 0.09)} DA</span>
                      </div>
                      <div className="flex justify-between font-bold text-green-600">
                        <span>Total TTC:</span>
                        <span>{formatCurrency(totalValue * 1.09)} DA</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {selectedCustomer && selectedBooks.size > 0 && (
                <Button 
                  onClick={createProformaWithSelection} 
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Créer le proforma
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog d'aperçu du proforma */}
      <Dialog open={showProformaPreview} onOpenChange={setShowProformaPreview}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Aperçu du Proforma
            </DialogTitle>
          </DialogHeader>
          
          {selectedCustomer && selectedBooks.size > 0 && (
            <div className="space-y-6">
              {/* En-tête client */}
              <div className="border rounded-lg p-4 bg-gray-50">
                <h3 className="font-bold text-lg mb-2">Informations Client</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="font-medium">Nom:</span> {selectedCustomer.name}
                  </div>
                  {selectedCustomer.phone && (
                    <div>
                      <span className="font-medium">Téléphone:</span> {selectedCustomer.phone}
                    </div>
                  )}
                  {selectedCustomer.address && (
                    <div className="col-span-2">
                      <span className="font-medium">Adresse:</span> {selectedCustomer.address}
                    </div>
                  )}
                  {selectedCustomer.email && (
                    <div className="col-span-2">
                      <span className="font-medium">Email:</span> {selectedCustomer.email}
                    </div>
                  )}
                </div>
              </div>

              {/* Champ remise */}
              <div className="border rounded-lg p-4 bg-blue-50">
                <div className="flex items-center gap-4">
                  <Label htmlFor="discount" className="font-medium text-sm">
                    Remise (%)
                  </Label>
                  <Input
                    id="discount"
                    type="number"
                    min="0"
                    max="100"
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(Number(e.target.value))}
                    className="w-24"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Tableau des livres */}
              <div>
                <h3 className="font-bold text-lg mb-3">Livres sélectionnés</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Titre</TableHead>
                      <TableHead>Auteur</TableHead>
                      <TableHead>Prix unitaire</TableHead>
                      <TableHead>Quantité</TableHead>
                      <TableHead>Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Array.from(selectedBooks.values()).map((book) => (
                      <TableRow key={book.id}>
                        <TableCell className="font-medium">{book.title}</TableCell>
                        <TableCell>{book.author}</TableCell>
                        <TableCell>{formatNumber(parseFloat(book.price))}</TableCell>
                        <TableCell>{book.selectedQuantity}</TableCell>
                        <TableCell>{formatNumber(parseFloat(book.price) * book.selectedQuantity)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Totaux */}
              <div className="border rounded-lg p-4 bg-blue-50">
                <div className="space-y-2">
                  {(() => {
                    const selectedBooksArray = Array.from(selectedBooks.values());
                    const subtotal = selectedBooksArray.reduce((sum, book) => 
                      sum + (parseFloat(book.price) * book.selectedQuantity), 0
                    );
                    const discountAmount = (subtotal * discountPercentage) / 100;
                    const afterDiscount = subtotal - discountAmount;
                    const taxAmount = afterDiscount * 0.09;
                    const totalAmount = afterDiscount + taxAmount;

                    return (
                      <>
                        <div className="flex justify-between">
                          <span>Sous-total HT:</span>
                          <span className="font-medium">{formatNumber(subtotal)}</span>
                        </div>
                        {discountPercentage > 0 && (
                          <div className="flex justify-between text-red-600">
                            <span>Remise ({discountPercentage}%):</span>
                            <span className="font-medium">-{formatNumber(discountAmount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>Après remise:</span>
                          <span className="font-medium">{formatNumber(afterDiscount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>TVA (9%):</span>
                          <span className="font-medium">{formatNumber(taxAmount)}</span>
                        </div>
                        <hr />
                        <div className="flex justify-between text-lg font-bold text-green-600">
                          <span>Total TTC:</span>
                          <span>{formatNumber(totalAmount)}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Boutons d'action */}
              <div className="flex gap-3 pt-4">
                <Button 
                  onClick={() => setShowProformaPreview(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Modifier la sélection
                </Button>
                <Button 
                  onClick={() => setShowProformaPreview(false)}
                  className="flex-1"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Fermer aperçu
                </Button>
                <Button variant="outline" className="flex-1">
                  <Printer className="h-4 w-4 mr-2" />
                  Imprimer PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}