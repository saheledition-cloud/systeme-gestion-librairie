import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

export default function ExcelDebug() {
  const [file, setFile] = useState<File | null>(null);
  const [debugInfo, setDebugInfo] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();

  const analyzeFile = async (selectedFile: File) => {
    try {
      setIsAnalyzing(true);
      const buffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      console.log('Structure complète du fichier Excel:', jsonData);

      let debugText = `ANALYSE DU FICHIER: ${selectedFile.name}\n`;
      debugText += `Nombre de feuilles: ${workbook.SheetNames.length}\n`;
      debugText += `Nom de la feuille: ${sheetName}\n`;
      debugText += `Nombre total de lignes: ${jsonData.length}\n`;
      debugText += `\nPREMIÈRES 10 LIGNES:\n`;
      
      for (let i = 0; i < Math.min(10, jsonData.length); i++) {
        const row = jsonData[i] as any[];
        debugText += `Ligne ${i + 1}: [${row ? row.map(cell => `"${cell || ''}"`).join(', ') : 'vide'}]\n`;
        debugText += `  Nombre de colonnes: ${row ? row.length : 0}\n`;
      }

      debugText += `\nCOLONNES DE LA PREMIÈRE LIGNE NON-VIDE:\n`;
      const firstNonEmptyRow = jsonData.find(row => row && (row as any[]).length > 0) as any[];
      if (firstNonEmptyRow) {
        firstNonEmptyRow.forEach((cell, index) => {
          debugText += `  Colonne ${index}: "${cell || ''}"\n`;
        });
      }

      setDebugInfo(debugText);
      
      toast({
        title: "Analyse terminée",
        description: "Vérifiez les détails ci-dessous pour comprendre la structure de votre fichier."
      });
    } catch (error) {
      console.error('Erreur d\'analyse:', error);
      toast({
        title: "Erreur d'analyse",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.match(/\.(xlsx|xls)$/i)) {
      toast({
        title: "Format non supporté",
        description: "Veuillez sélectionner un fichier Excel (.xlsx ou .xls)",
        variant: "destructive"
      });
      return;
    }

    setFile(selectedFile);
    analyzeFile(selectedFile);
  };

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Débogage Excel - Analyse de Structure</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileSelect}
            disabled={isAnalyzing}
          />
        </div>

        {isAnalyzing && (
          <div className="text-center py-4">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2" />
            <p>Analyse en cours...</p>
          </div>
        )}

        {debugInfo && (
          <div className="bg-gray-50 p-4 rounded border">
            <h3 className="font-semibold mb-2">Informations de débogage:</h3>
            <pre className="text-xs whitespace-pre-wrap font-mono max-h-96 overflow-auto">
              {debugInfo}
            </pre>
          </div>
        )}

        <div className="text-sm text-gray-600">
          <p className="mb-2">Ce composant analyse la structure exacte de votre fichier Excel pour identifier pourquoi l'import échoue.</p>
          <p className="font-mono text-xs bg-gray-50 p-3 rounded border">
            Format attendu: N° | ISBN | Nom du livre | Auteur | Spécialité/التخصص | Maison d'édition | Année | Nombre d'exemplaires | Prix | Type
          </p>
        </div>
      </CardContent>
    </Card>
  );
}