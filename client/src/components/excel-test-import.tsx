import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Upload, FileSpreadsheet, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import * as XLSX from 'xlsx';

interface ExcelImportProps {
  onComplete?: () => void;
}

export default function ExcelTestImport({ onComplete }: ExcelImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<any>(null);
  const [testData, setTestData] = useState<any[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const importMutation = useMutation({
    mutationFn: async (books: any[]) => {
      const results = { success: 0, errors: [] as string[], total: books.length };
      
      for (let i = 0; i < books.length; i++) { // Import complet
        const book = books[i];
        setProgress(((i + 1) / books.length) * 100);

        try {
          if (i % 50 === 0) {
            console.log(`Import en cours: ${i + 1}/${books.length}`);
          }
          await apiRequest("POST", "/api/books", book);
          results.success++;
        } catch (error: any) {
          console.error('Erreur pour le livre:', book, error);
          results.errors.push(`Livre ${i + 1}: ${error.message}`);
        }
      }

      return results;
    },
    onSuccess: (data) => {
      setResult(data);
      setIsProcessing(false);
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      
      toast({
        title: "Import terminé",
        description: `${data.success} livre(s) importé(s) sur ${data.total}`,
      });
      
      if (onComplete) onComplete();
    },
    onError: (error: Error) => {
      setIsProcessing(false);
      console.error("Erreur mutation:", error);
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
      const worksheet = workbook.Sheets['MARCHE OKKKKKKKKK'];
      
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
      const headerRowIndex = 11;
      const dataStartIndex = 12;
      
      // Extraire les en-têtes
      const headers = [];
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: headerRowIndex, c: col });
        const cell = worksheet[cellAddress];
        headers.push(cell ? String(cell.v || '') : '');
      }

      // Extraire toutes les données
      const extractedData = [];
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
          extractedData.push(rowData);
        }
      }

      // Convertir en format livre
      const books = extractedData.map((row) => {
        const book = {
          title: row['العنوان'] ? String(row['العنوان']).trim() : '',
          author: row['المؤلف'] ? String(row['المؤلف']).trim() : '',
          isbn: row['ISBN'] ? String(row['ISBN']).trim() : null,
          publisher: row['دار النشر '] ? String(row['دار النشر ']).trim() : null,
          specialty: row['التخصص '] ? String(row['التخصص ']).trim() : null,
          quantity: row['الكمية '] ? Number(row['الكمية ']) || 0 : 0,
          price: row['السعر '] ? String(row['السعر ']) : "0",
          publishYear: row['السنة '] ? Number(row['السنة ']) || null : null,
          category: null,
          lowStockThreshold: 5,
          description: null
        };

        return book;
      }).filter(book => book.title && book.author);

      setTestData(books);

      toast({
        title: "Fichier analysé",
        description: `${books.length} livre(s) valide(s) détecté(s) pour le test`,
      });

    } catch (error: any) {
      console.error("Erreur analyse:", error);
      toast({
        title: "Erreur d'analyse",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const processImport = () => {
    if (testData.length === 0) return;
    
    setIsProcessing(true);
    setProgress(0);
    
    console.log('Début import test avec:', testData);
    importMutation.mutate(testData);
  };

  const resetImport = () => {
    setFile(null);
    setResult(null);
    setProgress(0);
    setIsProcessing(false);
    setTestData([]);
  };

  return (
    <Card className="w-full max-w-3xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5" />
          Import Excel Complet - BOUMERDASS DIRECTION
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {!result && (
          <>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <p className="text-sm text-gray-600 mb-4">
                Version de test pour votre fichier BOUMERDASS DIRECTION.xlsx
              </p>
              <Input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="mt-4"
                disabled={isProcessing}
              />
            </div>

            {testData.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-medium">Données détectées ({testData.length} livres prêts à importer)</h4>
                
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-gray-50 p-2 font-medium text-sm">
                    Aperçu des livres à importer
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {testData.slice(0, 5).map((book, index) => (
                      <div key={index} className="p-3 border-b text-sm">
                        <div className="font-medium">{book.title}</div>
                        <div className="text-gray-600">Par: {book.author}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          ISBN: {book.isbn} | Prix: {book.price} DA | Quantité: {book.quantity}
                        </div>
                        {book.specialty && (
                          <Badge variant="outline" className="mt-1 text-xs">{book.specialty}</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button onClick={processImport} className="flex-1" disabled={isProcessing}>
                    <Upload className="h-4 w-4 mr-2" />
                    Importer tous les livres ({testData.length})
                  </Button>
                  <Button variant="outline" onClick={resetImport}>
                    Réinitialiser
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {isProcessing && (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-2">Test d'import en cours...</p>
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
              <h4 className="font-medium">Résultats du test</h4>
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
                <div className="text-sm text-blue-700">Total testé</div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-sm font-medium text-red-700">Erreurs détectées :</h5>
                <div className="max-h-32 overflow-y-auto bg-red-50 p-3 rounded text-xs space-y-1">
                  {result.errors.map((error: string, index: number) => (
                    <div key={index} className="text-red-700">{error}</div>
                  ))}
                </div>
              </div>
            )}

            <Button onClick={resetImport} className="w-full">
              Nouveau test
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}