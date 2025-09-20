import { useQuery } from "@tanstack/react-query";
import StatsCards from "@/components/stats-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Plus, Edit, Download, AlertTriangle, Database, FileText, Archive, Mail, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { BookStats, Book } from "@shared/schema";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: stats, isLoading: statsLoading } = useQuery<BookStats>({
    queryKey: ["/api/books/stats/overview"],
  });

  const { data: lowStockBooks, isLoading: lowStockLoading } = useQuery<Book[]>({
    queryKey: ["/api/books/stats/low-stock"],
  });

  const handleDownloadBackup = async (format: string) => {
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
        description: `Fichier ${filename} téléchargé`,
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Échec du téléchargement",
        variant: "destructive",
      });
    }
  };

  const handleCompleteBackup = async () => {
    try {
      toast({
        title: "Création de la sauvegarde complète...",
        description: "Génération en cours (base + code)",
      });

      const response = await fetch('/api/backup/complete');
      
      if (!response.ok) {
        throw new Error('Échec de la sauvegarde complète');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `sauvegarde-complete-${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Sauvegarde complète réussie",
        description: "Archive ZIP téléchargée avec base + code",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Échec de la sauvegarde complète",
        variant: "destructive",
      });
    }
  };

  const handleEmailBackup = async () => {
    const email = prompt('Entrez votre adresse email pour recevoir la sauvegarde:');
    if (!email) return;

    try {
      toast({
        title: "Envoi par email en cours...",
        description: "Préparation de la sauvegarde",
      });

      const response = await fetch('/api/backup/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });
      
      if (!response.ok) {
        throw new Error('Échec de l\'envoi email');
      }
      
      toast({
        title: "Email envoyé avec succès",
        description: `Sauvegarde envoyée à ${email}`,
      });
    } catch (error) {
      toast({
        title: "Erreur d'envoi",
        description: "Impossible d'envoyer l'email",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="border-b border-gray-200 pb-5">
        <h3 className="text-2xl font-bold leading-6 text-gray-900">Tableau de bord</h3>
        <p className="mt-2 max-w-4xl text-sm text-gray-500">
          Vue d'ensemble de votre inventaire de livres
        </p>
      </div>

      {/* Stats Cards */}
      <StatsCards stats={stats} isLoading={statsLoading} />

      {/* Recent Activity & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Low Stock Alert */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              Alertes Stock Faible
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStockLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-4 bg-gray-200 rounded animate-pulse" />
                ))}
              </div>
            ) : lowStockBooks && lowStockBooks.length > 0 ? (
              <div className="space-y-3">
                {lowStockBooks.slice(0, 5).map((book) => (
                  <div key={book.id} className="flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{book.title}</p>
                      <p className="text-xs text-gray-500">{book.author}</p>
                    </div>
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                      {book.quantity} restant
                    </span>
                  </div>
                ))}
                {lowStockBooks.length > 5 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLocation("/inventory?stockStatus=low-stock")}
                    className="w-full mt-3"
                  >
                    Voir tous ({lowStockBooks.length})
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">Aucune alerte de stock faible</p>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Actions Rapides</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button
                onClick={() => setLocation("/books/new")}
                className="w-full justify-start"
              >
                <Plus className="mr-2 h-4 w-4" />
                Ajouter un nouveau livre
              </Button>
              <Button
                variant="outline"
                onClick={() => setLocation("/inventory")}
                className="w-full justify-start"
              >
                <Edit className="mr-2 h-4 w-4" />
                Gérer l'inventaire
              </Button>
              <Button
                variant="outline"
                onClick={() => setLocation("/inventory?stockStatus=low-stock")}
                className="w-full justify-start"
              >
                <AlertTriangle className="mr-2 h-4 w-4" />
                Voir stock faible
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Backup & Export Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Individual Backups */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-blue-500" />
              Sauvegardes Individuelles
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button
                variant="outline"
                onClick={() => handleDownloadBackup('csv')}
                className="w-full justify-start"
              >
                <FileText className="mr-2 h-4 w-4" />
                Inventaire CSV (Temps Réel)
              </Button>
              <Button
                variant="outline"
                onClick={() => handleDownloadBackup('sql')}
                className="w-full justify-start"
              >
                <Database className="mr-2 h-4 w-4" />
                Base de Données SQL
              </Button>
              <Button
                variant="outline"
                onClick={() => handleDownloadBackup('json')}
                className="w-full justify-start"
              >
                <Package className="mr-2 h-4 w-4" />
                Données JSON
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Complete Backup Solutions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Archive className="h-5 w-5 text-green-500" />
              Sauvegardes Complètes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button
                onClick={handleCompleteBackup}
                className="w-full justify-start bg-green-600 hover:bg-green-700"
              >
                <Archive className="mr-2 h-4 w-4" />
                Sauvegarde ZIP Complète
              </Button>
              <Button
                variant="outline"
                onClick={handleEmailBackup}
                className="w-full justify-start border-blue-500 text-blue-600 hover:bg-blue-50"
              >
                <Mail className="mr-2 h-4 w-4" />
                Envoyer par Email
              </Button>
              <Button
                variant="outline"
                onClick={() => setLocation("/backup")}
                className="w-full justify-start"
              >
                <Download className="mr-2 h-4 w-4" />
                Centre de Sauvegarde
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
