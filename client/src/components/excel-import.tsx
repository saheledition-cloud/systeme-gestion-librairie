import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Upload, FileSpreadsheet, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import * as XLSX from 'xlsx';

interface ImportResult {
  success: number;
  errors: string[];
  total: number;
}

interface ExcelImportProps {
  onComplete?: () => void;
}

export default function ExcelImport({ onComplete }: ExcelImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewData, setPreviewData] = useState<any[] | null>(null);
  const [detectedColumns, setDetectedColumns] = useState<string[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const importMutation = useMutation({
    mutationFn: async (books: any[]) => {
      const results: ImportResult = {
        success: 0,
        errors: [],
        total: books.length
      };

      for (let i = 0; i < books.length; i++) {
        const book = books[i];
        setProgress(((i + 1) / books.length) * 100);

        try {
          await apiRequest("POST", "/api/books", book);
          results.success++;
        } catch (error: any) {
          results.errors.push(`Ligne ${i + 2}: ${error.message || 'Erreur inconnue'}`);
        }
      }

      return results;
    },
    onSuccess: (data) => {
      setResult(data);
      setIsProcessing(false);
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      
      if (data.success > 0) {
        toast({
          title: "Import terminé",
          description: `${data.success} livre(s) importé(s) avec succès`,
        });
      }
      
      if (data.errors.length > 0) {
        toast({
          title: "Erreurs d'import",
          description: `${data.errors.length} erreur(s) détectée(s)`,
          variant: "destructive",
        });
      }
      
      if (onComplete) {
        onComplete();
      }
    },
    onError: (error: Error) => {
      setIsProcessing(false);
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
          selectedFile.type === "application/vnd.ms-excel" ||
          selectedFile.name.endsWith('.xlsx') ||
          selectedFile.name.endsWith('.xls')) {
        setFile(selectedFile);
        setResult(null);
      } else {
        toast({
          title: "Format invalide",
          description: "Veuillez sélectionner un fichier Excel (.xlsx ou .xls)",
          variant: "destructive",
        });
      }
    }
  };

  const processExcelFile = async () => {
    if (!file) return;

    setIsProcessing(true);
    setProgress(0);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        throw new Error("Le fichier Excel est vide");
      }

      // Filtrer et mapper seulement les colonnes pertinentes
      const books = jsonData.map((row: any, index: number) => {
        // Fonction pour normaliser le texte arabe (supprimer les diacritiques et caractères spéciaux)
        const normalizeArabic = (text: string) => {
          return text
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // Diacritiques arabes
            .replace(/\s+/g, '') // Espaces
            .replace(/[\u200C\u200D\u200E\u200F]/g, '') // Caractères de contrôle
            .trim();
        };

        // Fonction pour trouver la valeur d'une colonne avec plusieurs noms possibles
        const findColumnValue = (possibleNames: string[]) => {
          const rowKeys = Object.keys(row);
          
          // D'abord, recherche exacte
          for (const name of possibleNames) {
            const value = row[name];
            if (value !== undefined && value !== null && value !== '') {
              return String(value).trim();
            }
          }
          
          // Recherche avec normalisation pour l'arabe et le français
          for (const name of possibleNames) {
            for (const key of rowKeys) {
              // Normalisation pour l'arabe
              if (/[\u0600-\u06FF]/.test(name) || /[\u0600-\u06FF]/.test(key)) {
                const normalizedName = normalizeArabic(name);
                const normalizedKey = normalizeArabic(key);
                if (normalizedName === normalizedKey || 
                    normalizedKey.includes(normalizedName) || 
                    normalizedName.includes(normalizedKey)) {
                  const value = row[key];
                  if (value !== undefined && value !== null && value !== '') {
                    return String(value).trim();
                  }
                }
              } else {
                // Normalisation pour le français/anglais
                const normalizedName = name.toLowerCase().trim().replace(/\s+/g, '');
                const normalizedKey = key.toLowerCase().trim().replace(/\s+/g, '');
                if (normalizedKey.includes(normalizedName) || normalizedName.includes(normalizedKey)) {
                  const value = row[key];
                  if (value !== undefined && value !== null && value !== '') {
                    return String(value).trim();
                  }
                }
              }
            }
          }
          
          return '';
        };

        // Mapping des colonnes avec tous les synonymes et traductions possibles
        const title = findColumnValue([
          // Français
          'nom du livre', 'titre', 'title', 'nom', 'livre', 'Nom du livre', 'Titre', 'Title', 'Nom', 'Livre',
          // Arabe - toutes les variantes possibles
          'العنوان', 'العنـوان', 'العنـــوان', 'اسم الكتاب', 'عنوان الكتاب', 'اسم', 'عنوان', 'كتاب', 'العنـــــوان'
        ]);
        
        const author = findColumnValue([
          // Français
          'auteur', 'author', 'Auteur', 'Author', 'écrivain', 'Écrivain',
          // Arabe - toutes les variantes
          'المؤلــــف', 'المؤلف', 'الكاتب', 'المؤلــف', 'كاتب', 'مؤلف'
        ]);
        
        const publisher = findColumnValue([
          // Français
          'maison d\'édition', 'publisher', 'editeur', 'éditeur', 'Maison d\'édition', 'Publisher', 'Editeur', 'Éditeur',
          'maison edition', 'edition', 'édition', 'Edition', 'Édition',
          // Arabe - toutes les variantes
          'الناشــر', 'الناشر', 'دار النشر', 'دار الطباعة', 'ناشر', 'طابع', 'مطبعة'
        ]);
        
        const isbn = findColumnValue([
          'ISBN', 'isbn', 'code', 'Code', 'CODE', 'رقم', 'رقم الكتاب', 'كود'
        ]);
        
        const publishYear = findColumnValue([
          // Français
          'année', 'year', 'annee', 'Année', 'Year', 'Annee', 'date', 'Date',
          // Arabe - toutes les variantes
          'سنة النشــــر', 'سنة النشر', 'سنة', 'تاريخ النشر', 'تاريخ', 'السنة'
        ]);
        
        const quantity = findColumnValue([
          // Français
          'nombre d\'exemplaires', 'quantité', 'quantity', 'stock', 'exemplaires', 
          'Nombre d\'exemplaires', 'Quantité', 'Quantity', 'Stock', 'Exemplaires',
          'nombre', 'Nombre', 'qte', 'Qte',
          // Arabe - toutes les variantes
          'الكميــــــــــة', 'الكمية', 'العدد', 'المخزون', 'كمية', 'عدد', 'مخزون'
        ]);
        
        const price = findColumnValue([
          // Français
          'prix', 'price', 'cost', 'Prix', 'Price', 'Cost', 'coût', 'Coût', 'tarif', 'Tarif',
          // Arabe - toutes les variantes
          'السعر', 'الثمن', 'التكلفة', 'سعر', 'ثمن', 'تكلفة'
        ]);

        const specialty = findColumnValue([
          // Français
          'spécialité', 'specialite', 'specialty', 'Spécialité', 'Specialité', 'Specialty',
          'domaine', 'Domaine', 'field', 'Field', 'sujet', 'Sujet', 'subject', 'Subject',
          // Arabe - toutes les variantes
          'التخصص', 'تخصص', 'المجال', 'مجال', 'الاختصاص', 'اختصاص'
        ]);

        // Validation des champs obligatoires
        if (!title) {
          throw new Error(`Ligne ${index + 2}: Titre du livre manquant`);
        }
        if (!author) {
          throw new Error(`Ligne ${index + 2}: Auteur manquant`);
        }

        return {
          title,
          author,
          isbn: isbn || '',
          publisher: publisher || '',
          publishYear: publishYear ? parseInt(publishYear) || new Date().getFullYear() : new Date().getFullYear(),
          quantity: quantity ? parseInt(quantity) || 0 : 0,
          price: price ? parseFloat(price.replace(/[^\d.,]/g, '').replace(',', '.')) || 0 : 0,
          category: null,
          specialty: specialty || '',
          description: null,
          lowStockThreshold: null
        };
      }).filter(book => book.title && book.author); // Filtrer les lignes vides

      if (books.length === 0) {
        throw new Error("Aucun livre valide trouvé dans le fichier");
      }

      importMutation.mutate(books);

    } catch (error: any) {
      setIsProcessing(false);
      toast({
        title: "Erreur de traitement",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const resetImport = () => {
    setFile(null);
    setResult(null);
    setProgress(0);
    setIsProcessing(false);
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5" />
          Import Excel - Stock de Livres
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {!result && (
          <>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  Colonnes supportées (français/arabe):
                </p>
                <div className="text-xs text-gray-500 space-y-1">
                  <p>• ISBN / رقم / كود</p>
                  <p>• Nom du livre / اسم الكتاب / العنوان</p>
                  <p>• Auteur / المؤلف / الكاتب</p>
                  <p>• Maison d'édition / الناشر / دار النشر</p>
                  <p>• Spécialité / التخصص / المجال</p>
                  <p>• Année / سنة النشر / السنة</p>
                  <p>• Nombre d'exemplaires / الكمية / العدد</p>
                  <p>• Prix / السعر / الثمن</p>
                </div>
              </div>
              <Input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="mt-4"
                disabled={isProcessing}
              />
            </div>

            {file && !isProcessing && (
              <div className="flex gap-3">
                <Button onClick={processExcelFile} className="flex-1">
                  <Upload className="h-4 w-4 mr-2" />
                  Importer {file.name}
                </Button>
                <Button variant="outline" onClick={() => setFile(null)}>
                  Annuler
                </Button>
              </div>
            )}

            {isProcessing && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span>Import en cours...</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="w-full" />
              </div>
            )}
          </>
        )}

        {result && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="flex flex-col items-center p-3 bg-green-50 rounded-lg">
                <CheckCircle className="h-8 w-8 text-green-600 mb-2" />
                <div className="text-2xl font-bold text-green-600">{result.success}</div>
                <div className="text-sm text-green-700">Succès</div>
              </div>
              <div className="flex flex-col items-center p-3 bg-red-50 rounded-lg">
                <XCircle className="h-8 w-8 text-red-600 mb-2" />
                <div className="text-2xl font-bold text-red-600">{result.errors.length}</div>
                <div className="text-sm text-red-700">Erreurs</div>
              </div>
              <div className="flex flex-col items-center p-3 bg-blue-50 rounded-lg">
                <AlertCircle className="h-8 w-8 text-blue-600 mb-2" />
                <div className="text-2xl font-bold text-blue-600">{result.total}</div>
                <div className="text-sm text-blue-700">Total</div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h4 className="font-medium text-red-800 mb-2">Erreurs détectées:</h4>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {result.errors.map((error, index) => (
                    <p key={index} className="text-sm text-red-700">• {error}</p>
                  ))}
                </div>
              </div>
            )}

            <Button onClick={resetImport} className="w-full">
              Nouvel import
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}