import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Upload, FileSpreadsheet, CheckCircle, XCircle, AlertCircle, Eye } from "lucide-react";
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

interface ColumnMapping {
  original: string;
  mapped: string;
  type: 'title' | 'author' | 'isbn' | 'publisher' | 'specialty' | 'quantity' | 'price' | 'unknown';
}

export default function ExcelImportEnhanced({ onComplete }: ExcelImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewData, setPreviewData] = useState<any[] | null>(null);
  const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([]);
  const [showPreview, setShowPreview] = useState(false);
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

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      await analyzeFile(selectedFile);
    }
  };

  const analyzeFile = async (file: File) => {
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array', cellText: false, cellDates: true });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Détecter automatiquement les en-têtes et les données
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
      let headerRowIndex = -1;
      let dataStartIndex = -1;
      
      // Chercher la ligne d'en-têtes (qui contient des mots comme العنوان, المؤلف, etc.)
      for (let row = 0; row <= Math.min(30, range.e.r); row++) {
        const rowData: string[] = [];
        for (let col = range.s.c; col <= range.e.c; col++) {
          const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
          const cell = worksheet[cellAddress];
          rowData.push(cell ? String(cell.v || '') : '');
        }
        
        // Vérifier si cette ligne contient des en-têtes typiques
        const arabicHeaders = ['العنوان', 'المؤلف', 'التخصص', 'دار النشر', 'الكمية', 'السعر', 'ISBN'];
        const hasHeaders = arabicHeaders.some(header => 
          rowData.some(cell => cell.includes(header))
        );
        
        if (hasHeaders) {
          headerRowIndex = row;
          dataStartIndex = row + 1;
          break;
        }
      }

      if (headerRowIndex === -1) {
        toast({
          title: "Format non reconnu",
          description: "Impossible de détecter les en-têtes dans le fichier",
          variant: "destructive",
        });
        return;
      }

      // Extraire les en-têtes
      const headers = [];
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: headerRowIndex, c: col });
        const cell = worksheet[cellAddress];
        headers.push(cell ? String(cell.v || '') : '');
      }

      // Extraire les données
      const jsonData = [];
      for (let row = dataStartIndex; row <= range.e.r; row++) {
        const rowData: any = {};
        let hasData = false;
        
        for (let col = range.s.c; col <= range.e.c; col++) {
          const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
          const cell = worksheet[cellAddress];
          const headerName = headers[col - range.s.c] || `Column_${col}`;
          const cellValue = cell ? cell.v : '';
          
          rowData[headerName] = cellValue;
          if (cellValue && String(cellValue).trim()) {
            hasData = true;
          }
        }
        
        if (hasData) {
          jsonData.push(rowData);
        }
      }

      if (jsonData.length === 0) {
        toast({
          title: "Aucune donnée",
          description: "Aucune ligne de données trouvée dans le fichier",
          variant: "destructive",
        });
        return;
      }

      // Analyser les colonnes
      const firstRow = jsonData[0] as any;
      const allColumns = Object.keys(firstRow);
      
      // Définitions des colonnes selon votre format Excel exact
      const fieldDefinitions = {
        title: {
          names: ['العنوان'],
          priority: 1
        },
        author: {
          names: ['المؤلف'],
          priority: 1
        },
        isbn: {
          names: ['ISBN'],
          priority: 2
        },
        publisher: {
          names: ['دار النشر ', 'دار النشر'],
          priority: 2
        },
        specialty: {
          names: ['التخصص ', 'التخصص'],
          priority: 3
        },
        quantity: {
          names: ['الكمية ', 'الكمية'],
          priority: 2
        },
        price: {
          names: ['السعر ', 'السعر'],
          priority: 2
        },
        publishYear: {
          names: ['السنة ', 'السنة'],
          priority: 3
        }
      };

      // Fonction de normalisation arabe
      const normalizeArabic = (text: string) => {
        return text
          .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
          .replace(/\s+/g, '')
          .replace(/[\u200C\u200D\u200E\u200F]/g, '')
          .trim();
      };

      // Mapper chaque colonne avec correspondance exacte
      const mappings: ColumnMapping[] = allColumns.map(col => {
        let mappedType = 'unknown';

        // Correspondance exacte pour votre format spécifique
        if (col === 'العنوان') {
          mappedType = 'title';
        } else if (col === 'المؤلف') {
          mappedType = 'author';
        } else if (col === 'ISBN') {
          mappedType = 'isbn';
        } else if (col === 'دار النشر ' || col === 'دار النشر') {
          mappedType = 'publisher';
        } else if (col === 'التخصص ' || col === 'التخصص') {
          mappedType = 'specialty';
        } else if (col === 'الكمية ' || col === 'الكمية') {
          mappedType = 'quantity';
        } else if (col === 'السعر ' || col === 'السعر') {
          mappedType = 'price';
        } else if (col === 'السنة ' || col === 'السنة') {
          mappedType = 'publishYear';
        }

        return {
          original: col,
          mapped: mappedType,
          type: mappedType as any
        };
      });

      setColumnMappings(mappings);
      setPreviewData(jsonData.slice(0, 5));

      const recognizedCount = mappings.filter(m => m.type !== 'unknown').length;
      const ignoredCount = mappings.filter(m => m.type === 'unknown').length;

      toast({
        title: "Analyse terminée",
        description: `${recognizedCount} colonne(s) reconnue(s), ${ignoredCount} ignorée(s)`,
      });

    } catch (error: any) {
      toast({
        title: "Erreur d'analyse",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const processExcelFile = async () => {
    if (!file || !previewData) return;

    setIsProcessing(true);
    setProgress(0);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array', cellText: false, cellDates: true });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Utiliser la même méthode d'extraction que lors de l'analyse
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
      const headerRowIndex = 11; // Ligne 12 (index 11)
      const dataStartIndex = 12; // Ligne 13 (index 12)
      
      // Extraire les en-têtes
      const headers = [];
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: headerRowIndex, c: col });
        const cell = worksheet[cellAddress];
        headers.push(cell ? String(cell.v || '') : '');
      }

      // Extraire toutes les données
      const jsonData = [];
      for (let row = dataStartIndex; row <= range.e.r; row++) {
        const rowData: any = {};
        let hasData = false;
        
        for (let col = range.s.c; col <= range.e.c; col++) {
          const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
          const cell = worksheet[cellAddress];
          const headerName = headers[col - range.s.c] || `Column_${col}`;
          const cellValue = cell ? cell.v : '';
          
          rowData[headerName] = cellValue;
          if (cellValue && String(cellValue).trim()) {
            hasData = true;
          }
        }
        
        if (hasData) {
          jsonData.push(rowData);
        }
      }

      // Utiliser les mappings pour extraire seulement les données pertinentes
      const books = jsonData.map((row: any, index: number) => {
        const bookData: any = {};

        columnMappings.forEach(mapping => {
          if (mapping.type !== 'unknown') {
            const value = row[mapping.original];
            if (value !== undefined && value !== null && value !== '') {
              bookData[mapping.type] = String(value).trim();
            }
          }
        });

        // Validation et conversion des données
        const title = bookData.title || '';
        const author = bookData.author || '';
        
        if (!title && !author) {
          return null; // Ligne vide
        }

        if (!title || !author) {
          throw new Error(`Ligne ${index + 2}: Titre et auteur obligatoires`);
        }

        try {
          return {
            title: title.trim(),
            author: author.trim(),
            isbn: bookData.isbn ? String(bookData.isbn).trim() : null,
            publisher: bookData.publisher ? String(bookData.publisher).trim() : null,
            specialty: bookData.specialty ? String(bookData.specialty).trim() : null,
            quantity: bookData.quantity ? parseInt(String(bookData.quantity)) || 0 : 0,
            price: bookData.price ? String(bookData.price).trim() : "0",
            publishYear: bookData.publishYear ? parseInt(String(bookData.publishYear)) || null : null,
            category: null,
            lowStockThreshold: 5,
            description: null
          };
        } catch (conversionError) {
          console.error(`Erreur conversion ligne ${index + 2}:`, conversionError, bookData);
          throw new Error(`Ligne ${index + 2}: Erreur de conversion des données - ${conversionError}`);
        }
      }).filter(book => book !== null);

      if (books.length === 0) {
        throw new Error("Aucun livre valide trouvé dans le fichier");
      }

      importMutation.mutate(books);

    } catch (error: any) {
      setIsProcessing(false);
      console.error("Erreur complète d'importation:", error);
      console.error("Stack trace:", error.stack);
      toast({
        title: "Erreur de traitement",
        description: `${error.message}. Vérifiez la console pour plus de détails.`,
        variant: "destructive",
      });
    }
  };

  const resetImport = () => {
    setFile(null);
    setResult(null);
    setProgress(0);
    setIsProcessing(false);
    setPreviewData(null);
    setColumnMappings([]);
    setShowPreview(false);
  };

  const getColumnTypeColor = (type: string) => {
    switch (type) {
      case 'title':
      case 'author':
        return 'bg-green-100 text-green-800';
      case 'isbn':
      case 'publisher':
      case 'quantity':
      case 'price':
        return 'bg-blue-100 text-blue-800';
      case 'specialty':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5" />
          Import Excel - Détection Automatique des Colonnes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {!result && (
          <>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  Le système détectera automatiquement les colonnes pertinentes et ignorera les autres
                </p>
                <div className="text-xs text-gray-500 space-y-1">
                  <p>• Colonnes requises : Titre, Auteur</p>
                  <p>• Colonnes optionnelles : ISBN, Éditeur, Spécialité, Quantité, Prix</p>
                  <p>• Support français et arabe</p>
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

            {columnMappings.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Colonnes détectées</h4>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setShowPreview(!showPreview)}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    {showPreview ? 'Masquer' : 'Aperçu'}
                  </Button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {columnMappings.map((mapping, index) => (
                    <div key={index} className="flex items-center justify-between p-2 border rounded">
                      <span className="text-sm font-mono">{mapping.original}</span>
                      <Badge className={getColumnTypeColor(mapping.type)}>
                        {mapping.type === 'unknown' ? 'Ignorée' : 
                         mapping.type === 'title' ? 'Titre' :
                         mapping.type === 'author' ? 'Auteur' :
                         mapping.type === 'isbn' ? 'ISBN' :
                         mapping.type === 'publisher' ? 'Éditeur' :
                         mapping.type === 'specialty' ? 'Spécialité' :
                         mapping.type === 'quantity' ? 'Quantité' :
                         mapping.type === 'price' ? 'Prix' : mapping.type}
                      </Badge>
                    </div>
                  ))}
                </div>

                {showPreview && previewData && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-gray-50 p-2 font-medium text-sm">
                      Aperçu des données (5 premières lignes)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-gray-100">
                          <tr>
                            {columnMappings.filter(m => m.type !== 'unknown').map(mapping => (
                              <th key={mapping.original} className="p-2 text-left">
                                {mapping.original}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.map((row, index) => (
                            <tr key={index} className="border-t">
                              {columnMappings.filter(m => m.type !== 'unknown').map(mapping => (
                                <td key={mapping.original} className="p-2">
                                  {row[mapping.original] || '-'}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                  <Button onClick={processExcelFile} className="flex-1" disabled={isProcessing}>
                    <Upload className="h-4 w-4 mr-2" />
                    Importer les données filtrées
                  </Button>
                  <Button variant="outline" onClick={resetImport}>
                    Annuler
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {isProcessing && (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-2">Import en cours...</p>
              <Progress value={progress} className="w-full" />
              <p className="text-xs text-gray-500 mt-1">{Math.round(progress)}% terminé</p>
            </div>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {result.success > 0 ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <XCircle className="h-5 w-5 text-red-600" />
              )}
              <h4 className="font-medium">Résultats de l'import</h4>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{result.success}</div>
                <div className="text-sm text-green-700">Succès</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg">
                <div className="text-2xl font-bold text-red-600">{result.errors.length}</div>
                <div className="text-sm text-red-700">Erreurs</div>
              </div>
              <div className="p-3 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{result.total}</div>
                <div className="text-sm text-blue-700">Total</div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium text-red-700">Erreurs détectées :</span>
                </div>
                <div className="max-h-32 overflow-y-auto bg-red-50 p-3 rounded text-xs space-y-1">
                  {result.errors.map((error, index) => (
                    <div key={index} className="text-red-700">{error}</div>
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