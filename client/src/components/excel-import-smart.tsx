import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Upload, AlertTriangle, CheckCircle, Plus, Merge } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import * as XLSX from 'xlsx';

interface ImportBook {
  title: string;
  author: string;
  isbn?: string;
  publisher?: string;
  specialty?: string;
  publishYear?: number;
  quantity: number;
  price: string;
  type?: 'locale' | 'importation';
  category?: string;
}

interface SimilarityMatch {
  existingBook: any;
  importBook: ImportBook;
  similarity: number;
  action: 'add' | 'merge' | 'skip';
}

interface ExcelImportProps {
  onComplete?: () => void;
}

// Fonction de calcul de similarité entre deux chaînes
function calculateSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) return 0;
  
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  if (s1 === s2) return 1;
  
  // Calcul de la distance de Levenshtein normalisée
  const matrix = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(null));
  
  for (let i = 0; i <= s1.length; i++) matrix[0][i] = i;
  for (let j = 0; j <= s2.length; j++) matrix[j][0] = j;
  
  for (let j = 1; j <= s2.length; j++) {
    for (let i = 1; i <= s1.length; i++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,
        matrix[j - 1][i] + 1,
        matrix[j - 1][i - 1] + cost
      );
    }
  }
  
  const maxLength = Math.max(s1.length, s2.length);
  return 1 - (matrix[s2.length][s1.length] / maxLength);
}

export default function ExcelImportSmart({ onComplete }: ExcelImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importData, setImportData] = useState<ImportBook[]>([]);
  const [similarityMatches, setSimilarityMatches] = useState<SimilarityMatch[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [step, setStep] = useState<'upload' | 'mapping' | 'analyze' | 'confirm'>('upload');
  const [detectedMapping, setDetectedMapping] = useState<Array<{ field: string; originalHeader: string; index: number }>>([]);
  const [importProgress, setImportProgress] = useState(0);
  const [importStatus, setImportStatus] = useState<string>("");
  const [isImporting, setIsImporting] = useState(false);
  const [importState, setImportState] = useState<{
    currentIndex: number;
    results: { added: number; merged: number; skipped: number; errors: string[] };
    isResuming: boolean;
  } | null>(null);
  const [importReport, setImportReport] = useState<{
    totalLines: number;
    processed: number;
    added: number;
    merged: number;
    skipped: number;
    errors: string[];
    show: boolean;
  } | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Vérifier s'il y a un import interrompu au chargement
  useEffect(() => {
    const savedState = loadImportState();
    if (savedState && savedState.matches && savedState.matches.length > 0) {
      toast({
        title: "Import interrompu détecté",
        description: "Un import précédent a été interrompu. Voulez-vous le reprendre ?",
        action: (
          <Button size="sm" onClick={resumeImport}>
            Reprendre
          </Button>
        ),
      });
    }
  }, []);

  const analyzeFile = async (selectedFile: File) => {
    try {
      setIsAnalyzing(true);
      const arrayBuffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      // Mapper les en-têtes dans l'ordre exact attendu
      const expectedHeaders = ['N°', 'ISBN', 'Nom du livre', 'Auteur', 'Maison d\'édition', 'Année', 'Nombre d\'exemplaires', 'Prix', 'Spécialité/التخصص', 'Type'];
      
      // Mapper les en-têtes possibles pour chaque colonne
      const headerMappings = {
        id: ['n°', 'numero', 'number', 'id'],
        isbn: ['isbn', 'code'],
        title: ['nom du livre', 'titre', 'title', 'livre', 'book'],
        author: ['auteur', 'author', 'écrivain'],
        publisher: ['maison d\'édition', 'editeur', 'publisher', 'edition'],
        year: ['année', 'year', 'annee'],
        quantity: ['nombre d\'exemplaires', 'quantité', 'quantity', 'stock', 'exemplaires'],
        price: ['prix', 'price', 'cost'],
        specialty: ['spécialité/التخصص', 'spécialité', 'specialité', 'specialty', 'التخصص'],
        type: ['type', 'category']
      };

      // Trouver la ligne d'en-tête avec la structure exacte
      let headerRowIndex = -1;
      
      for (let i = 0; i < Math.min(10, jsonData.length); i++) {
        const row = jsonData[i] as any[];
        if (!row) continue;
        
        // Vérifier si cette ligne contient les en-têtes attendus
        const rowStr = row.map(cell => String(cell || '').toLowerCase()).join('|');
        
        if (rowStr.includes('nom du livre') || rowStr.includes('auteur') || rowStr.includes('prix')) {
          headerRowIndex = i;
          break;
        }
      }

      if (headerRowIndex === -1) {
        throw new Error("En-têtes non trouvés. Assurez-vous que votre fichier Excel contient une ligne d'en-têtes avec les colonnes : N° | ISBN | Nom du livre | Auteur | Maison d'édition | Année | Nombre d'exemplaires | Prix | Spécialité/التخصص | Type");
      }

      // Utiliser l'ordre standard des colonnes (position 0-9)
      const columnMapping = {
        id: 0,
        isbn: 1, 
        title: 2,
        author: 3,
        publisher: 4,
        year: 5,
        quantity: 6,
        price: 7,
        specialty: 8,
        type: 9
      };

      // Extraire les données en utilisant le mapping dynamique
      const books: ImportBook[] = [];
      for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i] as any[];
        if (!row || row.length === 0) continue;

        // Extraire les valeurs selon le mapping
        const title = columnMapping.title !== undefined ? row[columnMapping.title] : null;
        const author = columnMapping.author !== undefined ? row[columnMapping.author] : null;
        const quantity = columnMapping.quantity !== undefined ? row[columnMapping.quantity] : null;
        const price = columnMapping.price !== undefined ? row[columnMapping.price] : null;
        
        // Vérifier les champs obligatoires
        if (!title || !author || quantity === null || quantity === undefined || !price) continue;

        const isbn = columnMapping.isbn !== undefined ? row[columnMapping.isbn] : '';
        const specialty = columnMapping.specialty !== undefined ? row[columnMapping.specialty] : '';
        const publisher = columnMapping.publisher !== undefined ? row[columnMapping.publisher] : '';
        const year = columnMapping.year !== undefined ? row[columnMapping.year] : null;
        const type = columnMapping.type !== undefined ? row[columnMapping.type] : '';

        // Validation du type
        const typeStr = String(type || '').toLowerCase().trim();
        let validType: 'importation' | 'locale' | undefined;
        if (typeStr === 'importation' || typeStr === 'import') {
          validType = 'importation';
        } else if (typeStr === 'locale' || typeStr === 'local') {
          validType = 'locale';
        }

        books.push({
          title: String(title || '').trim(),
          author: String(author || '').trim(),
          isbn: String(isbn || '').trim(),
          specialty: String(specialty || '').trim(),
          publisher: String(publisher || '').trim(),
          publishYear: year ? parseInt(String(year)) : undefined,
          quantity: parseInt(String(quantity)) || 0,
          price: String(price || '0'),
          type: validType
        });
      }

      if (books.length === 0) {
        throw new Error("Aucune donnée valide trouvée dans le fichier");
      }

      // Afficher le mapping détecté pour validation
      const detectedColumns = Object.entries(columnMapping).map(([field, index]) => {
        const headerRow = jsonData[headerRowIndex] as string[];
        const originalHeader = String(headerRow?.[index] || '');
        return { field, originalHeader, index };
      });
      
      console.log("Colonnes détectées automatiquement:", detectedColumns);
      setDetectedMapping(detectedColumns);
      
      setImportData(books);
      await analyzeSimilarities(books);
      setStep('mapping');
      
    } catch (error: any) {
      toast({
        title: "Erreur d'analyse",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzeSimilarities = async (books: ImportBook[]) => {
    try {
      // Récupérer tous les livres existants
      const response = await fetch('/api/books');
      const existingBooks = await response.json();
      
      const matches: SimilarityMatch[] = [];

      for (const importBook of books) {
        let bestMatch = null;
        let bestSimilarity = 0;

        for (const existingBook of existingBooks) {
          // Calcul de similarité du titre
          const titleSimilarity = calculateSimilarity(importBook.title, existingBook.title);
          
          // Vérification exacte de l'auteur et éditeur
          const authorMatch = importBook.author.toLowerCase() === existingBook.author.toLowerCase();
          const publisherMatch = importBook.publisher?.toLowerCase() === existingBook.publisher?.toLowerCase();

          // Critères de correspondance :
          // 1. Titre exactement identique + auteur + éditeur = fusion
          // 2. Similarité titre > 80% + auteur identique + éditeur identique = fusion
          let shouldMerge = false;
          let similarity = titleSimilarity;

          if (titleSimilarity === 1 && authorMatch && publisherMatch) {
            shouldMerge = true;
            similarity = 1;
          } else if (titleSimilarity >= 0.8 && authorMatch && publisherMatch) {
            shouldMerge = true;
            similarity = titleSimilarity;
          }

          if (shouldMerge && similarity > bestSimilarity) {
            bestMatch = existingBook;
            bestSimilarity = similarity;
          }
        }

        matches.push({
          existingBook: bestMatch,
          importBook,
          similarity: bestSimilarity,
          action: bestMatch ? 'merge' : 'add'
        });
      }

      setSimilarityMatches(matches);
    } catch (error) {
      console.error('Erreur lors de l\'analyse de similarité:', error);
    }
  };

  const handleActionChange = (index: number, action: 'add' | 'merge' | 'skip') => {
    setSimilarityMatches(prev => 
      prev.map((match, i) => i === index ? { ...match, action } : match)
    );
  };

  const saveImportState = (currentIndex: number, results: { added: number; merged: number; skipped: number; errors: string[] }) => {
    try {
      const state = {
        currentIndex,
        results,
        isResuming: false,
        matches: similarityMatches,
        timestamp: Date.now(),
        totalMatches: similarityMatches.length,
        version: "2.0" // Version pour éviter les conflits d'état
      };
      localStorage.setItem('excel_import_state', JSON.stringify(state));
      console.log(`État sauvegardé: index ${currentIndex}/${similarityMatches.length} (${Math.round((currentIndex/similarityMatches.length)*100)}%)`);
    } catch (error) {
      console.error('Erreur lors de la sauvegarde de l\'état:', error);
    }
  };

  const loadImportState = () => {
    const saved = localStorage.getItem('excel_import_state');
    if (saved) {
      try {
        const state = JSON.parse(saved);
        // Vérifier la version et que l'état est récent (moins de 1 heure)
        if (state.version === "2.0" && Date.now() - state.timestamp < 3600000) {
          console.log(`État chargé: reprise depuis l'index ${state.currentIndex}/${state.totalMatches || state.matches?.length || 0}`);
          return state;
        } else {
          console.log('État obsolète détecté, suppression...');
          localStorage.removeItem('excel_import_state');
        }
      } catch (error) {
        console.error('Erreur lors du chargement de l\'état:', error);
        localStorage.removeItem('excel_import_state');
      }
    }
    return null;
  };

  const clearImportState = () => {
    localStorage.removeItem('excel_import_state');
  };

  const resumeImport = () => {
    const savedState = loadImportState();
    if (savedState && savedState.matches) {
      console.log(`Reprise de l'importation depuis l'index ${savedState.currentIndex}`);
      
      setSimilarityMatches(savedState.matches);
      setImportState({
        currentIndex: savedState.currentIndex,
        results: savedState.results,
        isResuming: true
      });
      
      // Afficher immédiatement la barre de progression pour la reprise
      setIsImporting(true);
      const currentProgress = Math.round((savedState.currentIndex / savedState.matches.length) * 100);
      setImportProgress(currentProgress);
      setImportStatus(`Reprise de l'import à partir de l'élément ${savedState.currentIndex + 1}/${savedState.matches.length} (${currentProgress}% complété)...`);
      
      // Naviguer vers l'étape de confirmation si nécessaire
      setStep('confirm');
      
      toast({
        title: "Import repris",
        description: `Reprise à partir de l'élément ${savedState.currentIndex + 1} sur ${savedState.matches.length} (${currentProgress}% complété)`,
      });
      
      // Démarrer automatiquement l'upload après un petit délai
      setTimeout(() => {
        importMutation.mutate();
      }, 1500);
    }
  };

  const importMutation = useMutation({
    mutationFn: async () => {
      setIsImporting(true);
      
      // Vérifier s'il y a un état à reprendre
      const startIndex = importState?.currentIndex || 0;
      let added = importState?.results.added || 0;
      let merged = importState?.results.merged || 0;
      let skipped = importState?.results.skipped || 0;
      const errors: string[] = importState?.results.errors || [];
      const total = similarityMatches.length;

      // Définir la progression initiale correctement
      const initialProgress = Math.round((startIndex / total) * 100);
      setImportProgress(initialProgress);

      if (importState?.isResuming) {
        setImportStatus(`Reprise de l'import à partir de l'élément ${startIndex + 1}/${total} (${initialProgress}% complété)...`);
        await new Promise(resolve => setTimeout(resolve, 1000));
      } else {
        setImportProgress(0);
      }

      // Boucle d'importation - CRITIQUE: commencer à startIndex, pas à 0
      for (let i = startIndex; i < similarityMatches.length; i++) {
        const match = similarityMatches[i];
        const currentProgress = Math.round(((i + 1) / total) * 100);
        
        setImportStatus(`Traitement ${i + 1}/${total}: ${match.importBook.title.substring(0, 40)}...`);
        setImportProgress(currentProgress);

        try {
          if (match.action === 'skip') {
            skipped++;
            // Sauvegarder l'état APRÈS traitement réussi
            saveImportState(i + 1, { added, merged, skipped, errors });
            continue;
          }

          if (match.action === 'merge' && match.existingBook) {
            // Vérifier si ce livre n'a pas déjà été fusionné (protection contre doublons)
            try {
              const response = await fetch(`/api/books/${match.existingBook.id}`);
              if (response.ok) {
                const currentBook = await response.json();
                const newQuantity = currentBook.quantity + match.importBook.quantity;
                await apiRequest("PATCH", `/api/books/${match.existingBook.id}`, {
                  quantity: newQuantity
                });
                merged++;
              } else {
                // Le livre n'existe plus, l'ajouter comme nouveau
                await apiRequest("POST", "/api/books", match.importBook);
                added++;
              }
            } catch (error) {
              // En cas d'erreur, ajouter comme nouveau livre
              await apiRequest("POST", "/api/books", match.importBook);
              added++;
            }
          } else if (match.action === 'add') {
            // Vérifier si ce livre n'existe pas déjà (protection contre doublons)
            const existingCheck = await fetch(`/api/books?search=${encodeURIComponent(match.importBook.title)}&author=${encodeURIComponent(match.importBook.author)}`);
            const existingBooks = await existingCheck.json();
            
            const isDuplicate = existingBooks.some((book: any) => 
              book.title.toLowerCase().trim() === match.importBook.title.toLowerCase().trim() &&
              book.author.toLowerCase().trim() === match.importBook.author.toLowerCase().trim()
            );
            
            if (!isDuplicate) {
              await apiRequest("POST", "/api/books", match.importBook);
              added++;
            } else {
              console.log(`Livre déjà existant, ignoré: ${match.importBook.title}`);
              skipped++;
            }
          }
          
          // Sauvegarder l'état APRÈS traitement réussi
          saveImportState(i + 1, { added, merged, skipped, errors });
          
        } catch (error: any) {
          console.error(`Erreur lors du traitement du livre ${match.importBook.title}:`, error);
          errors.push(`${match.importBook.title}: ${error.message}`);
          // Sauvegarder l'état même en cas d'erreur pour éviter de re-traiter
          saveImportState(i + 1, { added, merged, skipped, errors });
        }

        // Petite pause pour permettre l'affichage de la progression
        await new Promise(resolve => setTimeout(resolve, 30));
      }

      setImportProgress(100);
      setImportStatus("Import terminé!");
      clearImportState(); // Nettoyer l'état sauvegardé
      setImportState(null);
      // Garder la barre visible plus longtemps pour montrer le résultat final
      setTimeout(() => setIsImporting(false), 3000);

      return { added, merged, skipped, errors };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      
      const totalProcessed = result.added + result.merged + result.skipped;
      
      // Créer le rapport détaillé
      setImportReport({
        totalLines: similarityMatches.length,
        processed: totalProcessed,
        added: result.added,
        merged: result.merged,
        skipped: result.skipped,
        errors: result.errors,
        show: true
      });
      
      toast({
        title: "Import terminé",
        description: `Total traité: ${totalProcessed} | ${result.added} ajoutés, ${result.merged} fusionnés, ${result.skipped} ignorés`,
      });
      
      if (result.errors.length > 0) {
        toast({
          title: `${result.errors.length} erreurs d'import`,
          description: result.errors.slice(0, 2).join("; ") + (result.errors.length > 2 ? "..." : ""),
          variant: "destructive",
        });
      }

      // Afficher un rapport détaillé dans la console
      console.log("Rapport d'import détaillé:", {
        totalLignesFichier: similarityMatches.length,
        totalTraité: totalProcessed,
        ajoutés: result.added,
        fusionnés: result.merged,
        ignorés: result.skipped,
        erreurs: result.errors.length,
        détailErreurs: result.errors
      });

      onComplete?.();
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur d'import",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      analyzeFile(selectedFile);
    }
  };

  if (step === 'upload') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Import intelligent de stock</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Alerte pour import interrompu */}
          {!isImporting && loadImportState() && (
            <div className="mb-6 p-4 bg-orange-50 border-l-4 border-orange-400 rounded">
              <div className="flex items-start space-x-3">
                <AlertTriangle className="w-6 h-6 text-orange-500 mt-0.5" />
                <div className="flex-1">
                  <div className="text-lg font-semibold text-orange-800 mb-1">
                    Import interrompu détecté
                  </div>
                  <div className="text-sm text-orange-700 mb-3">
                    Un import précédent a été interrompu à l'élément {loadImportState()?.currentIndex || 0} sur {loadImportState()?.totalMatches || loadImportState()?.matches?.length || 0} livres.
                    <br />
                    Reprendre là où vous vous êtes arrêté pour éviter les doublons.
                  </div>
                  <div className="flex space-x-3">
                    <Button 
                      onClick={resumeImport}
                      className="bg-orange-600 hover:bg-orange-700 text-white"
                    >
                      Reprendre l'import ({Math.round(((loadImportState()?.currentIndex || 0) / (loadImportState()?.totalMatches || loadImportState()?.matches?.length || 1)) * 100)}% complété)
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={clearImportState}
                      className="border-orange-300 text-orange-700 hover:bg-orange-50"
                    >
                      Ignorer et commencer un nouvel import
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="text-sm text-gray-600">
            <p className="mb-2">Format Excel requis - colonnes dans cet ordre exact :</p>
            <p className="font-mono text-xs bg-gray-50 p-3 rounded border">
              N° | ISBN | Nom du livre | Auteur | Maison d'édition | Année | Nombre d'exemplaires | Prix | Spécialité/التخصص | Type
            </p>
            <p className="mt-2 text-xs text-orange-600">
              ⚠️ La colonne Type doit contenir uniquement "locale" ou "importation"
            </p>
          </div>
          
          <div className="space-y-2">
            <label htmlFor="file-upload" className="block text-sm font-medium">
              Sélectionner un fichier Excel
            </label>
            <Input
              id="file-upload"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              disabled={isAnalyzing}
            />
          </div>

          {isAnalyzing && (
            <div className="flex items-center space-x-2 text-blue-600">
              <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full" />
              <span>Analyse du fichier en cours...</span>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // Étape de validation du mapping des colonnes
  if (step === 'mapping') {
    const fieldLabels: { [key: string]: string } = {
      id: 'N°',
      isbn: 'ISBN',
      title: 'Nom du livre',
      author: 'Auteur',
      specialty: 'Spécialité',
      publisher: 'Maison d\'édition',
      year: 'Année',
      quantity: 'Nombre d\'exemplaires',
      price: 'Prix',
      type: 'Type'
    };

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              <span>Colonnes détectées automatiquement</span>
            </CardTitle>
            <p className="text-sm text-gray-600">
              Le système a analysé votre fichier et détecté {detectedMapping.length} colonnes. Vérifiez la correspondance avant de continuer.
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {detectedMapping.map(({ field, originalHeader }) => (
                <div key={field} className="flex items-center justify-between p-3 border rounded-lg bg-green-50">
                  <div>
                    <div className="font-medium text-green-800">{fieldLabels[field] || field}</div>
                    <div className="text-sm text-gray-600">→ "{originalHeader}"</div>
                  </div>
                  <CheckCircle className="w-4 h-4 text-green-500" />
                </div>
              ))}
            </div>
            
            <div className="bg-blue-50 p-4 rounded-lg mb-6">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="w-5 h-5 text-blue-500 mt-0.5" />
                <div>
                  <div className="font-medium text-blue-800">Données détectées</div>
                  <div className="text-sm text-blue-700">
                    {importData.length} livre(s) prêt(s) à être importé(s) avec la détection automatique
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-3">
              <Button 
                onClick={() => setStep('analyze')}
                className="flex-1"
              >
                Continuer avec cette détection
              </Button>
              <Button 
                variant="outline"
                onClick={() => {
                  setStep('upload');
                  setFile(null);
                  setImportData([]);
                  setDetectedMapping([]);
                }}
              >
                Recommencer
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === 'analyze') {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Analyse de similarité - {similarityMatches.length} livres détectés</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Livre à importer</TableHead>
                    <TableHead>Livre existant</TableHead>
                    <TableHead>Similarité</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {similarityMatches.map((match, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="font-medium">{match.importBook.title}</div>
                          <div className="text-sm text-gray-500">
                            {match.importBook.author} - {match.importBook.publisher}
                          </div>
                          <div className="text-sm">
                            Qté: {match.importBook.quantity} | Prix: {match.importBook.price} DA | Type: {match.importBook.type || 'Non spécifié'}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {match.existingBook ? (
                          <div className="space-y-1">
                            <div className="font-medium">{match.existingBook.title}</div>
                            <div className="text-sm text-gray-500">
                              {match.existingBook.author} - {match.existingBook.publisher}
                            </div>
                            <div className="text-sm">Qté actuelle: {match.existingBook.quantity}</div>
                          </div>
                        ) : (
                          <span className="text-gray-400">Aucune correspondance</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {match.existingBook && (
                          <Badge variant={match.similarity >= 0.8 ? "default" : "secondary"}>
                            {Math.round(match.similarity * 100)}%
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Select 
                          value={match.action} 
                          onValueChange={(value: 'add' | 'merge' | 'skip') => handleActionChange(index, value)}
                        >
                          <SelectTrigger className="w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="add">
                              <div className="flex items-center space-x-1">
                                <Plus className="w-3 h-3" />
                                <span>Ajouter</span>
                              </div>
                            </SelectItem>
                            {match.existingBook && (
                              <SelectItem value="merge">
                                <div className="flex items-center space-x-1">
                                  <Merge className="w-3 h-3" />
                                  <span>Fusionner</span>
                                </div>
                              </SelectItem>
                            )}
                            <SelectItem value="skip">Ignorer</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            
            {/* Barre de progression - Reste visible pendant et après l'import */}
            {(isImporting || importProgress > 0) && (
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Progression de l'import</span>
                  <span>{importProgress}%</span>
                </div>
                <Progress value={importProgress} className="w-full" />
                <div className={`text-sm ${importProgress === 100 ? 'text-green-600' : 'text-gray-600'}`}>
                  {importStatus}
                </div>
                {importState?.isResuming && (
                  <div className="text-sm text-blue-600 bg-blue-50 p-2 rounded">
                    🔄 Import repris - Traitement des éléments restants...
                  </div>
                )}
                
                {/* Bouton pour masquer la barre une fois l'import terminé */}
                {importProgress === 100 && !isImporting && (
                  <div className="mt-2">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        setImportProgress(0);
                        setImportStatus("");
                      }}
                    >
                      Masquer la progression
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Détection d'import interrompu */}
            {!isImporting && loadImportState() && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-yellow-800">
                      Import interrompu détecté
                    </div>
                    <div className="text-xs text-yellow-600">
                      Élément {loadImportState()?.currentIndex + 1} / {loadImportState()?.matches?.length} - Reprendre l'upload ?
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <Button size="sm" variant="outline" onClick={clearImportState}>
                      Ignorer
                    </Button>
                    <Button size="sm" onClick={resumeImport}>
                      Reprendre Upload
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Rapport détaillé d'import */}
            {importReport?.show && (
              <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-green-800">Rapport d'import détaillé</h4>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => setImportReport(null)}
                  >
                    ✕
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-gray-700">Lignes dans le fichier Excel:</div>
                    <div className="font-medium">{importReport.totalLines}</div>
                  </div>
                  <div>
                    <div className="text-gray-700">Total traité:</div>
                    <div className="font-medium">{importReport.processed}</div>
                  </div>
                  <div>
                    <div className="text-green-700">Livres ajoutés:</div>
                    <div className="font-medium text-green-800">{importReport.added}</div>
                  </div>
                  <div>
                    <div className="text-blue-700">Livres fusionnés:</div>
                    <div className="font-medium text-blue-800">{importReport.merged}</div>
                  </div>
                  <div>
                    <div className="text-yellow-700">Lignes ignorées:</div>
                    <div className="font-medium text-yellow-800">{importReport.skipped}</div>
                  </div>
                  <div>
                    <div className="text-red-700">Erreurs:</div>
                    <div className="font-medium text-red-800">{importReport.errors.length}</div>
                  </div>
                </div>

                {importReport.totalLines !== importReport.processed && (
                  <div className="mt-3 p-2 bg-yellow-100 border border-yellow-300 rounded text-sm">
                    <strong>Différence détectée:</strong> {importReport.totalLines - importReport.processed} ligne(s) n'ont pas été traitées.
                    <br />
                    <span className="text-xs text-gray-600">
                      Causes possibles: lignes vides, en-têtes, données manquantes (titre, auteur, prix ou quantité)
                    </span>
                  </div>
                )}

                {importReport.errors.length > 0 && (
                  <div className="mt-3">
                    <div className="text-sm font-medium text-red-700 mb-1">Détail des erreurs:</div>
                    <div className="max-h-32 overflow-y-auto text-xs bg-red-50 p-2 rounded">
                      {importReport.errors.map((error, index) => (
                        <div key={index} className="mb-1">{error}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            
            <div className="flex justify-end space-x-2 mt-4">
              <Button variant="outline" onClick={() => setStep('upload')} disabled={isImporting}>
                Retour
              </Button>
              <Button 
                onClick={() => importMutation.mutate()}
                disabled={importMutation.isPending || isImporting}
              >
                {importMutation.isPending || isImporting ? "Import en cours..." : "Confirmer l'import"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}