import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Search, User, BookOpen, X, Settings } from "lucide-react";
import ProformaPreview from "@/pages/proforma-preview";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { Book, Customer } from "@shared/schema";

interface SelectedBook extends Book {
  selectedQuantity: number;
}

export default function CustomerBookSelector() {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [publisherFilter, setPublisherFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedBooks, setSelectedBooks] = useState<Map<number, SelectedBook>>(new Map());
  const [discountPercentage, setDiscountPercentage] = useState(0);
  const [showPreviewPage, setShowPreviewPage] = useState(false);
  const [showAutoSelectDialog, setShowAutoSelectDialog] = useState(false);
  const [localePercentage, setLocalePercentage] = useState(30);
  const [importationPercentage, setImportationPercentage] = useState(70);
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [specialtyPercentages, setSpecialtyPercentages] = useState<{[key: string]: number}>({});
  const [defaultQuantity, setDefaultQuantity] = useState(1);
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

  const autoSelectBooks = () => {
    if (!maxBudget || maxBudget <= 0) {
      toast({
        title: "Budget requis",
        description: "Veuillez spécifier un budget maximum",
        variant: "destructive",
      });
      return;
    }

    if (localePercentage + importationPercentage !== 100) {
      toast({
        title: "Pourcentages incorrects",
        description: "La somme des pourcentages Type doit être égale à 100%",
        variant: "destructive",
      });
      return;
    }

    // Vérifier que la somme des pourcentages de spécialité = 100%
    const specialtySum = Object.values(specialtyPercentages).reduce((sum, val) => sum + val, 0);
    if (Object.keys(specialtyPercentages).length > 0 && specialtySum !== 100) {
      toast({
        title: "Pourcentages Spécialité incorrects",
        description: "La somme des pourcentages Spécialité doit être égale à 100%",
        variant: "destructive",
      });
      return;
    }

    // Séparer les livres par type et filtrer ceux qui ont au moins le nombre d'exemplaires requis
    const localeBooks = (books as Book[]).filter(book => book.type === "locale" && book.quantity >= defaultQuantity);
    const importationBooks = (books as Book[]).filter(book => book.type === "importation" && book.quantity >= defaultQuantity);

    // Grouper par spécialité si des pourcentages sont spécifiés
    const booksBySpecialty: {[key: string]: Book[]} = {};
    if (Object.keys(specialtyPercentages).length > 0) {
      for (const book of [...localeBooks, ...importationBooks]) {
        const specialty = book.specialty || "Sans spécialité";
        if (!booksBySpecialty[specialty]) {
          booksBySpecialty[specialty] = [];
        }
        booksBySpecialty[specialty].push(book);
      }
    }

    // Trier par prix croissant pour optimiser le budget
    localeBooks.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    importationBooks.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));

    const newSelection = new Map<number, SelectedBook>();
    let currentBudget = 0;
    let localeCount = 0;
    let importationCount = 0;
    const specialtyCount: {[key: string]: number} = {};

    // Calculer le nombre de livres cibles par type
    const totalBooksTarget = Math.floor(maxBudget / 100); // Estimation basée sur prix moyen
    const localeTarget = Math.floor(totalBooksTarget * localePercentage / 100);
    const importationTarget = Math.floor(totalBooksTarget * importationPercentage / 100);

    // Si sélection par spécialité
    if (Object.keys(specialtyPercentages).length > 0) {
      for (const [specialty, percentage] of Object.entries(specialtyPercentages)) {
        const targetForSpecialty = Math.floor(totalBooksTarget * percentage / 100);
        const booksForSpecialty = booksBySpecialty[specialty] || [];
        booksForSpecialty.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
        
        let countForSpecialty = 0;
        for (const book of booksForSpecialty) {
          if (countForSpecialty >= targetForSpecialty) break;
          const bookPrice = parseFloat(book.price);
          const actualQuantity = defaultQuantity; // Utiliser exactement le nombre demandé
          const totalPrice = bookPrice * actualQuantity;
          
          if (currentBudget + totalPrice <= maxBudget) {
            newSelection.set(book.id, { ...book, selectedQuantity: actualQuantity });
            currentBudget += totalPrice;
            countForSpecialty++;
            specialtyCount[specialty] = (specialtyCount[specialty] || 0) + 1;
            
            if (book.type === "locale") localeCount++;
            else if (book.type === "importation") importationCount++;
          }
        }
      }
    } else {
      // Sélection par type seulement
      // Sélectionner les livres locale
      for (const book of localeBooks) {
        if (localeCount >= localeTarget) break;
        const bookPrice = parseFloat(book.price);
        const actualQuantity = defaultQuantity; // Utiliser exactement le nombre demandé
        const totalPrice = bookPrice * actualQuantity;
        
        if (currentBudget + totalPrice <= maxBudget) {
          newSelection.set(book.id, { ...book, selectedQuantity: actualQuantity });
          currentBudget += totalPrice;
          localeCount++;
        }
      }

      // Sélectionner les livres importation
      for (const book of importationBooks) {
        if (importationCount >= importationTarget) break;
        const bookPrice = parseFloat(book.price);
        const actualQuantity = defaultQuantity; // Utiliser exactement le nombre demandé
        const totalPrice = bookPrice * actualQuantity;
        
        if (currentBudget + totalPrice <= maxBudget) {
          newSelection.set(book.id, { ...book, selectedQuantity: actualQuantity });
          currentBudget += totalPrice;
          importationCount++;
        }
      }
    }

    setSelectedBooks(newSelection);
    setShowAutoSelectDialog(false);

    const specialtyInfo = Object.keys(specialtyCount).length > 0 
      ? `, par spécialité: ${Object.entries(specialtyCount).map(([s, c]) => `${s}: ${c}`).join(", ")}`
      : "";

    toast({
      title: "Sélection automatique terminée",
      description: `${localeCount} livres locale et ${importationCount} livres importation sélectionnés pour ${formatCurrency(currentBudget)} DA${specialtyInfo}`,
    });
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
    new Set((books as Book[]).map((book: Book) => book.publisher).filter((publisher): publisher is string => Boolean(publisher)))
  );

  const uniqueAuthors = Array.from(
    new Set((books as Book[]).map((book: Book) => book.author).filter((author): author is string => Boolean(author)))
  );

  const uniqueYears = Array.from(
    new Set((books as Book[]).map((book: Book) => book.publishYear).filter((year): year is number => Boolean(year)))
  ).sort((a, b) => b - a);

  const uniqueCategories = Array.from(
    new Set((books as Book[]).map((book: Book) => book.category).filter((category): category is string => Boolean(category)))
  );

  const uniqueSpecialties = Array.from(
    new Set((books as Book[]).map((book: Book) => book.specialty).filter((specialty): specialty is string => Boolean(specialty)))
  );

  const uniqueTypes = Array.from(
    new Set((books as Book[]).map((book: Book) => book.type).filter((type): type is string => Boolean(type)))
  );

  const filteredBooks = (books as Book[]).filter((book: Book) => {
    // Recherche globale dans titre et auteur
    const matchesGlobalSearch = !globalSearch || 
      book.title.toLowerCase().includes(globalSearch.toLowerCase()) ||
      book.author.toLowerCase().includes(globalSearch.toLowerCase());
    
    // Filtres spécifiques
    const matchesSearch = !searchTerm || 
      book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.author.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPublisher = !publisherFilter || book.publisher === publisherFilter;
    const matchesAuthor = !authorFilter || book.author === authorFilter;
    const matchesYear = !yearFilter || book.publishYear?.toString() === yearFilter;
    const matchesCategory = !categoryFilter || book.category === categoryFilter;
    const matchesSpecialty = !specialtyFilter || book.specialty === specialtyFilter;
    const matchesType = !typeFilter || book.type === typeFilter;
    
    return matchesGlobalSearch && matchesSearch && matchesPublisher && matchesAuthor && matchesYear && matchesCategory && matchesSpecialty && matchesType;
  });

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
              {/* Client sélectionné */}
              {selectedCustomer ? (
                <div className="border rounded-lg p-4 bg-green-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-green-800">Client sélectionné</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveCustomer}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">{selectedCustomer.name}</p>
                    <p className="text-gray-600">{selectedCustomer.phone}</p>
                    <p className="text-gray-600">{selectedCustomer.address}</p>
                  </div>
                </div>
              ) : (
                /* Liste des clients */
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {customersLoading ? (
                    <div>Chargement des clients...</div>
                  ) : (
                    (customers as Customer[]).map((customer: Customer) => (
                      <div
                        key={customer.id}
                        className="border rounded-lg p-3 cursor-pointer hover:bg-gray-50"
                        onClick={() => handleCustomerSelect(customer)}
                      >
                        <div className="font-medium">{customer.name}</div>
                        <div className="text-sm text-gray-600">{customer.phone}</div>
                        <div className="text-sm text-gray-600">{customer.address}</div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Résumé de la sélection */}
              {selectedBooks.size > 0 && (
                <div className="border rounded-lg p-4 bg-blue-50">
                  <h3 className="font-medium text-blue-800 mb-2">Résumé</h3>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Livres sélectionnés:</span>
                      <span className="font-medium">{selectedBooks.size}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total exemplaires:</span>
                      <span className="font-medium">
                        {Array.from(selectedBooks.values()).reduce((sum, book) => sum + book.selectedQuantity, 0)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total HT:</span>
                      <span className="font-medium">{formatCurrency(totalValue)} DA</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sélection des Livres */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Sélectionner Livres
                </CardTitle>
                <Dialog open={showAutoSelectDialog} onOpenChange={setShowAutoSelectDialog}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Settings className="h-4 w-4 mr-2" />
                      Sélection Auto
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Sélection Automatique de Livres</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="locale-percentage">% Livres Locale</Label>
                          <Input
                            id="locale-percentage"
                            type="number"
                            min="0"
                            max="100"
                            value={localePercentage}
                            onChange={(e) => {
                              const value = parseInt(e.target.value) || 0;
                              setLocalePercentage(value);
                              setImportationPercentage(100 - value);
                            }}
                          />
                        </div>
                        <div>
                          <Label htmlFor="importation-percentage">% Livres Importation</Label>
                          <Input
                            id="importation-percentage"
                            type="number"
                            min="0"
                            max="100"
                            value={importationPercentage}
                            onChange={(e) => {
                              const value = parseInt(e.target.value) || 0;
                              setImportationPercentage(value);
                              setLocalePercentage(100 - value);
                            }}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="max-budget">Budget Maximum (DA)</Label>
                          <Input
                            id="max-budget"
                            type="number"
                            min="0"
                            value={maxBudget}
                            onChange={(e) => setMaxBudget(parseInt(e.target.value) || 0)}
                            placeholder="Ex: 50000"
                          />
                        </div>
                        <div>
                          <Label htmlFor="default-quantity">Nombre d'exemplaires par livre</Label>
                          <Input
                            id="default-quantity"
                            type="number"
                            min="1"
                            max="10"
                            value={defaultQuantity}
                            onChange={(e) => setDefaultQuantity(parseInt(e.target.value) || 1)}
                            placeholder="Ex: 1"
                          />
                        </div>
                      </div>
                      
                      {/* Sélection par spécialité (optionnel) */}
                      <div className="space-y-2">
                        <Label>Répartition par Spécialité (optionnel)</Label>
                        <div className="text-sm text-gray-600">
                          Laissez vide pour sélection par type uniquement
                        </div>
                        {uniqueSpecialties.map((specialty) => (
                          <div key={specialty} className="flex items-center space-x-2">
                            <Label className="flex-1 text-sm">{specialty}</Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              className="w-20"
                              value={specialtyPercentages[specialty] || ""}
                              onChange={(e) => {
                                const value = parseInt(e.target.value) || 0;
                                setSpecialtyPercentages(prev => ({
                                  ...prev,
                                  [specialty]: value
                                }));
                              }}
                              placeholder="%"
                            />
                            <span className="text-sm">%</span>
                          </div>
                        ))}
                        {Object.keys(specialtyPercentages).length > 0 && (
                          <div className="text-sm">
                            Total: {Object.values(specialtyPercentages).reduce((sum, val) => sum + val, 0)}%
                          </div>
                        )}
                      </div>
                      <div className="flex justify-end space-x-2">
                        <Button 
                          variant="outline" 
                          onClick={() => setShowAutoSelectDialog(false)}
                        >
                          Annuler
                        </Button>
                        <Button onClick={autoSelectBooks}>
                          Sélectionner
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {/* Recherche globale */}
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Recherche globale : titre ou auteur du livre..."
                    className="pl-10"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Filtres avancés */}
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
                <Select onValueChange={(value) => setPublisherFilter(value === "all" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Éditeur" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les éditeurs</SelectItem>
                    {uniquePublishers.map((publisher) => (
                      <SelectItem key={publisher} value={publisher}>
                        {publisher}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select onValueChange={(value) => setAuthorFilter(value === "all" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Auteur" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les auteurs</SelectItem>
                    {uniqueAuthors.map((author) => (
                      <SelectItem key={author} value={author}>
                        {author}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select onValueChange={(value) => setYearFilter(value === "all" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Année" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les années</SelectItem>
                    {uniqueYears.map((year) => (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select onValueChange={(value) => setCategoryFilter(value === "all" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les catégories</SelectItem>
                    {uniqueCategories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select onValueChange={(value) => setSpecialtyFilter(value === "all" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="التخصص" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">كل التخصصات</SelectItem>
                    {uniqueSpecialties.map((specialty) => (
                      <SelectItem key={specialty} value={specialty}>
                        {specialty}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select onValueChange={(value) => setTypeFilter(value === "all" ? "" : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les types</SelectItem>
                    {uniqueTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type === "locale" ? "Locale" : type === "importation" ? "Importation" : type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button 
                  variant="outline" 
                  onClick={() => {
                    setGlobalSearch("");
                    setPublisherFilter("");
                    setAuthorFilter("");
                    setYearFilter("");
                    setCategoryFilter("");
                    setSpecialtyFilter("");
                    setTypeFilter("");
                    setSearchTerm("");
                  }}
                >
                  <X className="h-4 w-4 mr-2" />
                  Effacer filtres
                </Button>
              </div>

              {/* Liste des livres */}
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {booksLoading ? (
                  <div>Chargement des livres...</div>
                ) : (
                  filteredBooks.map((book: Book) => {
                    const isSelected = selectedBooks.has(book.id);
                    const selectedBook = selectedBooks.get(book.id);
                    
                    return (
                      <div key={book.id} className="border rounded-lg p-4">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => handleBookSelect(book, !!checked)}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-4">
                              <div className="flex-1">
                                <h3 className="font-medium truncate">{book.title}</h3>
                                <p className="text-sm text-gray-600">{book.author}</p>
                                <p className="text-sm text-gray-500">{book.publisher}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-medium">{formatCurrency(parseFloat(book.price))} DA</p>
                                <div className="space-y-1">
                                  <Badge variant={book.quantity > 5 ? "default" : book.quantity > 0 ? "secondary" : "destructive"}>
                                    Stock: {book.quantity}
                                  </Badge>
                                  <div className="text-xs text-gray-500">
                                    {book.quantity} exemplaire{book.quantity > 1 ? 's' : ''} disponible{book.quantity > 1 ? 's' : ''}
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            {isSelected && (
                              <div className="mt-3 flex items-center gap-2">
                                <Label htmlFor={`qty-${book.id}`} className="text-sm">Quantité:</Label>
                                <Input
                                  id={`qty-${book.id}`}
                                  type="number"
                                  min="1"
                                  max={book.quantity}
                                  value={selectedBook?.selectedQuantity || 1}
                                  onChange={(e) => handleQuantityChange(book.id, parseInt(e.target.value))}
                                  className="w-20"
                                />
                                <span className="text-sm text-gray-600">
                                  Total: {formatCurrency(parseFloat(book.price) * (selectedBook?.selectedQuantity || 1))} DA
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}