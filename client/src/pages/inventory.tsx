import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import BookTable from "@/components/book-table";
import ExcelImportSmart from "@/components/excel-import-smart";
import ExcelDebug from "@/components/excel-debug";
import { Plus, Search, FileSpreadsheet, Trash2, CheckSquare, Square, Bug } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Book, BookFilters } from "@shared/schema";

export default function Inventory() {
  const [, setLocation] = useLocation();
  const [filters, setFilters] = useState<BookFilters>({});
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isDebugDialogOpen, setIsDebugDialogOpen] = useState(false);
  const [selectedBooks, setSelectedBooks] = useState<Set<number>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: books, isLoading, refetch } = useQuery<Book[]>({
    queryKey: ["/api/books", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      
      const response = await fetch(`/api/books?${params}`);
      if (!response.ok) throw new Error("Failed to fetch books");
      return response.json();
    },
  });

  // Fonctions de sélection
  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedBooks(new Set());
      setSelectAll(false);
    } else {
      const allBookIds = new Set((books || []).map(book => book.id));
      setSelectedBooks(allBookIds);
      setSelectAll(true);
    }
  };

  const handleSelectBook = (bookId: number) => {
    const newSelected = new Set(selectedBooks);
    if (newSelected.has(bookId)) {
      newSelected.delete(bookId);
    } else {
      newSelected.add(bookId);
    }
    setSelectedBooks(newSelected);
    setSelectAll(newSelected.size === (books || []).length);
  };

  const deleteSelectedMutation = useMutation({
    mutationFn: async () => {
      const bookIds = Array.from(selectedBooks);
      return apiRequest("DELETE", "/api/books/bulk-delete", { bookIds });
    },
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setSelectedBooks(new Set());
      setSelectAll(false);
      
      if (result.successCount > 0) {
        toast({
          title: "Suppression réussie",
          description: `${result.successCount} livre(s) supprimé(s) avec leurs proformas/factures associées`,
        });
      }
      
      if (result.errors && result.errors.length > 0) {
        toast({
          title: "Erreurs de suppression",
          description: result.errors.slice(0, 3).join("; "),
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", "/api/inventory/clear-all");
    },
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setSelectedBooks(new Set());
      setSelectAll(false);
      toast({
        title: "Stock vidé avec succès",
        description: `${result.invoicesDeleted} proforma(s) et ${result.booksDeleted} livre(s) supprimés`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSearch = (search: string) => {
    setFilters(prev => ({ ...prev, search }));
  };

  const handleCategoryFilter = (category: string) => {
    setFilters(prev => ({ 
      ...prev, 
      category: category === "all" ? undefined : category 
    }));
  };

  const handleStockStatusFilter = (stockStatus: string) => {
    setFilters(prev => ({ 
      ...prev, 
      stockStatus: stockStatus === "all" ? undefined : stockStatus as 'in-stock' | 'low-stock' | 'out-of-stock'
    }));
  };

  const handleTypeFilter = (type: string) => {
    setFilters(prev => ({ 
      ...prev, 
      type: type === "all" ? undefined : type as 'locale' | 'importation'
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header with Search and Actions */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h3 className="text-2xl font-bold leading-6 text-gray-900">Inventaire des Livres</h3>
          <p className="mt-2 text-sm text-gray-700">Gérez votre collection de livres</p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none flex gap-2">
          <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Importer Excel
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>Import intelligent de stock Excel</DialogTitle>
              </DialogHeader>
              <ExcelImportSmart onComplete={() => setIsImportDialogOpen(false)} />
            </DialogContent>
          </Dialog>

          <Dialog open={isDebugDialogOpen} onOpenChange={setIsDebugDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Bug className="mr-2 h-4 w-4" />
                Analyser Excel
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>Analyse de fichier Excel</DialogTitle>
              </DialogHeader>
              <ExcelDebug />
            </DialogContent>
          </Dialog>

          {/* Boutons de sélection multiple */}
          <Button 
            variant="outline" 
            onClick={handleSelectAll}
            disabled={!books || books.length === 0}
          >
            {selectAll ? <CheckSquare className="mr-2 h-4 w-4" /> : <Square className="mr-2 h-4 w-4" />}
            {selectAll ? "Désélectionner tout" : "Sélectionner tout"}
          </Button>

          {selectedBooks.size > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Supprimer sélection ({selectedBooks.size})
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                  <AlertDialogDescription>
                    Voulez-vous vraiment supprimer {selectedBooks.size} livre(s) sélectionné(s) ? 
                    Cette action supprimera également les proformas et factures associées.
                    Cette action est irréversible.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteSelectedMutation.mutate()}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    Oui, supprimer
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={!books || books.length === 0}>
                <Trash2 className="mr-2 h-4 w-4" />
                Vider le stock
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Vider complètement le stock</AlertDialogTitle>
                <AlertDialogDescription>
                  Voulez-vous vraiment vider complètement le stock ? Cette action supprimera :
                  <br />• Tous les {books?.length || 0} livre(s)
                  <br />• Toutes les proformas et factures existantes
                  <br />Cette action est permanente et irréversible.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => deleteAllMutation.mutate()}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Oui, vider le stock
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button onClick={() => setLocation("/books/new")}>
            <Plus className="mr-2 h-4 w-4" />
            Ajouter un livre
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-1">
                Rechercher
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  id="search"
                  placeholder="Titre, auteur, ISBN..."
                  className="pl-10"
                  onChange={(e) => handleSearch(e.target.value)}
                />
              </div>
            </div>
            
            <div>
              <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">
                Catégorie
              </label>
              <Select onValueChange={handleCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Toutes les catégories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les catégories</SelectItem>
                  <SelectItem value="fiction">Fiction</SelectItem>
                  <SelectItem value="non-fiction">Non-fiction</SelectItem>
                  <SelectItem value="children">Enfants</SelectItem>
                  <SelectItem value="academic">Académique</SelectItem>
                  <SelectItem value="biography">Biographie</SelectItem>
                  <SelectItem value="science">Science</SelectItem>
                  <SelectItem value="history">Histoire</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label htmlFor="stock-status" className="block text-sm font-medium text-gray-700 mb-1">
                État du stock
              </label>
              <Select onValueChange={handleStockStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les états" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les états</SelectItem>
                  <SelectItem value="in-stock">En stock</SelectItem>
                  <SelectItem value="low-stock">Stock faible</SelectItem>
                  <SelectItem value="out-of-stock">Rupture</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="type" className="block text-sm font-medium text-gray-700 mb-1">
                Type
              </label>
              <Select onValueChange={handleTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les types</SelectItem>
                  <SelectItem value="locale">Locale</SelectItem>
                  <SelectItem value="importation">Importation</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Books Table */}
      <BookTable 
        books={books || []} 
        isLoading={isLoading} 
        onRefetch={refetch}
        selectedBooks={selectedBooks}
        onSelectBook={handleSelectBook}
      />
    </div>
  );
}