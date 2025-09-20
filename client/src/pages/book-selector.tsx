import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { Book } from "@shared/schema";

interface SelectedBook extends Book {
  selectedQuantity: number;
}

export default function BookSelector() {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBooks, setSelectedBooks] = useState<Map<number, SelectedBook>>(new Map());

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["/api/books"],
  });

  // Filtrer les livres selon la recherche
  const filteredBooks = (books as Book[]).filter((book: Book) =>
    book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    book.author.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (book.isbn || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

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
    const newSelected = new Map(selectedBooks);
    const selectedBook = newSelected.get(bookId);
    if (selectedBook && quantity > 0 && quantity <= selectedBook.quantity) {
      newSelected.set(bookId, { ...selectedBook, selectedQuantity: quantity });
      setSelectedBooks(newSelected);
    }
  };

  const createProformaWithBooks = () => {
    const selectedBooksArray = Array.from(selectedBooks.values());
    if (selectedBooksArray.length === 0) return;

    // Stocker les livres sélectionnés dans sessionStorage pour les récupérer dans le formulaire
    sessionStorage.setItem('selectedBooksForProforma', JSON.stringify(selectedBooksArray));
    setLocation("/proformas/new");
  };

  const totalValue = Array.from(selectedBooks.values()).reduce(
    (sum, book) => sum + parseFloat(book.price) * book.selectedQuantity,
    0
  );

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
            <h1 className="text-2xl font-bold">Sélectionner des livres</h1>
            <p className="text-gray-600">Choisissez les livres à ajouter au proforma</p>
          </div>
        </div>
        {selectedBooks.size > 0 && (
          <Button onClick={createProformaWithBooks}>
            <Plus className="h-4 w-4 mr-2" />
            Créer proforma ({selectedBooks.size} livres)
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Liste des livres */}
        <div className="lg:col-span-3">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Rechercher par titre, auteur ou ISBN..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">Chargement des livres...</div>
              ) : (
                <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">Sélect.</TableHead>
                        <TableHead>Livre</TableHead>
                        <TableHead>Auteur</TableHead>
                        <TableHead>Prix</TableHead>
                        <TableHead>Stock</TableHead>
                        <TableHead>Quantité</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredBooks.map((book: Book) => {
                        const isSelected = selectedBooks.has(book.id);
                        const selectedBook = selectedBooks.get(book.id);
                        
                        return (
                          <TableRow key={book.id} className={isSelected ? "bg-blue-50" : ""}>
                            <TableCell>
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(checked) => handleBookSelect(book, checked as boolean)}
                              />
                            </TableCell>
                            <TableCell>
                              <div>
                                <div className="font-medium text-gray-900">{book.title}</div>
                                <div className="text-sm text-gray-500">{book.isbn}</div>
                              </div>
                            </TableCell>
                            <TableCell>{book.author}</TableCell>
                            <TableCell className="font-medium">
                              {formatCurrency(parseFloat(book.price))} DA
                            </TableCell>
                            <TableCell>
                              <Badge variant={book.quantity > 5 ? "default" : book.quantity > 0 ? "secondary" : "destructive"}>
                                {book.quantity} en stock
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {isSelected && (
                                <Input
                                  type="number"
                                  min="1"
                                  max={book.quantity}
                                  value={selectedBook?.selectedQuantity || 1}
                                  onChange={(e) => handleQuantityChange(book.id, parseInt(e.target.value) || 1)}
                                  className="w-20"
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

        {/* Résumé de la sélection */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Sélection ({selectedBooks.size})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedBooks.size === 0 ? (
                <p className="text-gray-500 text-sm">Aucun livre sélectionné</p>
              ) : (
                <>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {Array.from(selectedBooks.values()).map((book) => (
                      <div key={book.id} className="p-2 bg-gray-50 rounded text-sm">
                        <div className="font-medium truncate">{book.title}</div>
                        <div className="text-gray-600">
                          {book.selectedQuantity} x {formatNumber(parseFloat(book.price))}
                        </div>
                        <div className="font-medium text-right">
                          {formatNumber(parseFloat(book.price) * book.selectedQuantity)}
                        </div>
                      </div>
                    ))}
                  </div>
                  <hr />
                  <div>
                    <div className="flex justify-between font-bold">
                      <span>Total HT:</span>
                      <span>{formatNumber(totalValue)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>TVA (9%):</span>
                      <span>{formatNumber(totalValue * 0.09)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-green-600">
                      <span>Total TTC:</span>
                      <span>{formatNumber(totalValue * 1.09)}</span>
                    </div>
                  </div>
                  <Button 
                    onClick={createProformaWithBooks} 
                    className="w-full"
                    disabled={selectedBooks.size === 0}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Créer le proforma
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}