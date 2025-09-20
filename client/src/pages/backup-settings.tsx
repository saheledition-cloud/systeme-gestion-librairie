import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Mail, Download, Clock, Shield, Database, Code } from "lucide-react";

export default function BackupSettings() {
  const [email, setEmail] = useState("");
  const [frequency, setFrequency] = useState("weekly");
  const [includeSourceCode, setIncludeSourceCode] = useState(true);
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const { toast } = useToast();

  const handleDownloadBackup = async (format: string) => {
    setIsSending(true);
    try {
      const response = await fetch(`/api/backup/download/${format}`);
      
      if (!response.ok) {
        throw new Error('Échec du téléchargement');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      
      // Récupérer le nom du fichier depuis les headers
      const contentDisposition = response.headers.get('content-disposition');
      const filename = contentDisposition 
        ? contentDisposition.split('filename=')[1].replace(/"/g, '')
        : `sauvegarde-${format}-${new Date().toISOString().split('T')[0]}.${format}`;
      
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Téléchargement réussi",
        description: `Fichier ${filename} téléchargé avec succès`,
      });
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Échec du téléchargement de la sauvegarde",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleDownloadAll = async () => {
    setIsSending(true);
    try {
      const response = await fetch('/api/backup/download-all');
      
      if (!response.ok) {
        throw new Error('Échec du téléchargement');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `sauvegarde-complete-${new Date().toISOString().split('T')[0]}.txt`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Téléchargement réussi",
        description: "Sauvegarde complète téléchargée avec succès",
      });
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Échec du téléchargement",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleStartAutoBackup = async () => {
    if (!email || !email.includes('@')) {
      toast({
        title: "Erreur",
        description: "Veuillez saisir une adresse email valide",
        variant: "destructive",
      });
      return;
    }

    setIsStarting(true);
    try {
      const response = await apiRequest("POST", "/api/backup/start", { 
        userEmail: email, 
        frequency 
      });
      const result = await response.json();
      
      toast({
        title: "Sauvegardes automatiques démarrées",
        description: result.message,
      });
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Échec du démarrage des sauvegardes automatiques",
        variant: "destructive",
      });
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Sauvegarde Automatique</h1>
        <p className="text-muted-foreground">
          Configurez les sauvegardes automatiques de votre base de données et code source par email
        </p>
      </div>

      <div className="grid gap-6">
        {/* Configuration principale */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Configuration des Sauvegardes
            </CardTitle>
            <CardDescription>
              Configurez l'envoi automatique de vos données par email
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Adresse Email de Destination</Label>
              <Input
                id="email"
                type="email"
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                L'adresse où vous recevrez vos sauvegardes
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="frequency">Fréquence des Sauvegardes</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir la fréquence" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Quotidien (tous les jours)</SelectItem>
                  <SelectItem value="weekly">Hebdomadaire (recommandé)</SelectItem>
                  <SelectItem value="monthly">Mensuel</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="source-code"
                checked={includeSourceCode}
                onCheckedChange={setIncludeSourceCode}
              />
              <Label htmlFor="source-code" className="flex items-center gap-2">
                <Code className="h-4 w-4" />
                Inclure le code source complet
              </Label>
            </div>
          </CardContent>
        </Card>

        {/* Actions de téléchargement */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Base SQL
              </CardTitle>
              <CardDescription>
                Pour restauration PostgreSQL
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={() => handleDownloadBackup('sql')}
                disabled={isSending}
                className="w-full"
                variant="outline"
              >
                {isSending ? "..." : "Télécharger SQL"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Download className="h-5 w-5" />
                Données CSV
              </CardTitle>
              <CardDescription>
                Pour consultation Excel
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={() => handleDownloadBackup('csv')}
                disabled={isSending}
                className="w-full"
                variant="outline"
              >
                {isSending ? "..." : "Télécharger CSV"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="h-5 w-5" />
                Format JSON
              </CardTitle>
              <CardDescription>
                Données structurées
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={() => handleDownloadBackup('json')}
                disabled={isSending}
                className="w-full"
                variant="outline"
              >
                {isSending ? "..." : "Télécharger JSON"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Tout en Un
              </CardTitle>
              <CardDescription>
                Sauvegarde complète
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleDownloadAll}
                disabled={isSending}
                className="w-full"
              >
                {isSending ? "..." : "Télécharger Tout"}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Informations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Contenu des Sauvegardes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-blue-500" />
                  <span className="font-medium">Base de Données</span>
                </div>
                <ul className="text-sm text-muted-foreground space-y-1 ml-6">
                  <li>• Tous vos livres et leur stock</li>
                  <li>• Clients et informations</li>
                  <li>• Factures et proformas</li>
                  <li>• Format SQL pour restauration</li>
                  <li>• Format CSV pour consultation</li>
                </ul>
              </div>
              
              {includeSourceCode && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Code className="h-4 w-4 text-green-500" />
                    <span className="font-medium">Code Source</span>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-6">
                    <li>• Application complète</li>
                    <li>• Interface utilisateur</li>
                    <li>• Serveur backend</li>
                    <li>• Configuration base de données</li>
                    <li>• Archive compressée</li>
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Instructions de restauration */}
        <Card>
          <CardHeader>
            <CardTitle>Instructions de Restauration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <h4 className="font-medium">Pour restaurer vos données :</h4>
              <ol className="text-sm text-muted-foreground space-y-1 ml-4">
                <li>1. Installez PostgreSQL sur votre ordinateur</li>
                <li>2. Créez une nouvelle base de données</li>
                <li>3. Importez le fichier .sql reçu par email</li>
                <li>4. Décompressez l'archive du code source</li>
                <li>5. Configurez les variables d'environnement</li>
                <li>6. Démarrez l'application avec npm run dev</li>
              </ol>
            </div>
            
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
              <p className="text-sm">
                <strong>Conseil :</strong> Conservez vos sauvegardes dans un dossier dédié 
                et testez régulièrement la restauration pour vous assurer que tout fonctionne.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}