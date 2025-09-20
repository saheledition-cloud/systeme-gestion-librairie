import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Edit, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { Book } from "@shared/schema";

interface BookTableProps {
  books: Book[];
  isLoading: boolean;
  onRefetch: () => void;
  selectedBooks?: Set<number>;
  onSelectBook?: (bookId: number) => void;
}

export default function BookTable({ books, isLoading, onRefetch, selectedBooks, onSelectBook }: BookTableProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/books/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Livre supprimé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books/stats/overview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books/stats/low-stock"] });
      onRefetch();
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStockStatus = (book: Book) => {
    const threshold = book.lowStockThreshold || 5;
    if (book.quantity === 0) {
      return { text: "Rupture", variant: "destructive" as const };
    } else if (book.quantity <= threshold) {
      return { text: "Stock faible", variant: "secondary" as const };
    } else {
      return { text: "En stock", variant: "default" as const };
    }
  };

  const formatPrice = (price: string) => {
    return `${parseFloat(price).toFixed(2)} DA`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!books.length) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun livre trouvé</h3>
            <p className="text-gray-500 mb-6">Commencez par ajouter des livres à votre inventaire.</p>
            <Button onClick={() => setLocation("/books/new")}>
              Ajouter un livre
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                {selectedBooks && onSelectBook && (
                  <TableHead className="w-[50px]">
                    <span className="sr-only">Sélection</span>
                  </TableHead>
                )}
                <TableHead className="w-[60px]">N°</TableHead>
                <TableHead>ISBN</TableHead>
                <TableHead>Nom du livre</TableHead>
                <TableHead>Auteur</TableHead>
                <TableHead>Spécialité</TableHead>
                <TableHead>Maison d'édition</TableHead>
                <TableHead>Année</TableHead>
                <TableHead>Nombre d'exemplaires</TableHead>
                <TableHead>Prix</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {books.map((book, index) => {
                const status = getStockStatus(book);
                return (
                  <TableRow key={book.id} className="hover:bg-gray-50">
                    {selectedBooks && onSelectBook && (
                      <TableCell className="text-center">
                        <Checkbox
                          checked={selectedBooks.has(book.id)}
                          onCheckedChange={() => onSelectBook(book.id)}
                        />
                      </TableCell>
                    )}
                    <TableCell className="text-center font-medium text-gray-700">
                      {index + 1}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium text-gray-900">{book.isbn}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center">
                        <div className="h-12 w-12 flex-shrink-0 bg-gray-100 rounded flex items-center justify-center">
                          <span className="text-xs font-medium text-gray-500">
                            {book.title.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">{book.title}</div>
                          {book.category && (
                            <div className="text-sm text-gray-500 capitalize">{book.category}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">{book.author}</TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {book.specialty || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {book.publisher || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {book.publishYear || "—"}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{book.quantity}</span>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {formatPrice(book.price)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {book.type ? (
                        <span className={`px-2 py-1 rounded text-xs ${
                          book.type === 'locale' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {book.type}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.text}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setLocation(`/books/edit/${book.id}`)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                              <AlertDialogDescription>
                                Êtes-vous sûr de vouloir supprimer "{book.title}" ? Cette action est irréversible.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Annuler</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteMutation.mutate(book.id)}
                                disabled={deleteMutation.isPending}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                {deleteMutation.isPending ? "Suppression..." : "Supprimer"}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
