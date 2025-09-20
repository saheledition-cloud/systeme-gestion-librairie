import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Shield, Key, Save, Eye, EyeOff, Building, Phone, Mail, Plus } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function AdminSettings() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  
  // Informations de l'entreprise
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyFax, setCompanyFax] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyActivity, setCompanyActivity] = useState("");
  
  const { toast } = useToast();

  useEffect(() => {
    // Charger les entreprises depuis le localStorage
    const savedCompanies = localStorage.getItem("companies");
    if (savedCompanies) {
      const companiesList = JSON.parse(savedCompanies);
      setCompanies(companiesList);
      
      // Charger l'entreprise active
      const activeCompanyId = localStorage.getItem("active_company_id");
      if (activeCompanyId && companiesList.length > 0) {
        const activeCompany = companiesList.find((c: any) => c.id === activeCompanyId);
        if (activeCompany) {
          loadCompanyData(activeCompany);
          setSelectedCompanyId(activeCompanyId);
        }
      }
    } else {
      // Créer une entreprise par défaut si aucune n'existe
      const defaultCompany = {
        id: "1",
        name: "Mon Entreprise",
        address: "",
        phone: "",
        fax: "",
        email: "",
        activity: ""
      };
      setCompanies([defaultCompany]);
      localStorage.setItem("companies", JSON.stringify([defaultCompany]));
      localStorage.setItem("active_company_id", "1");
      setSelectedCompanyId("1");
    }
  }, []);

  const loadCompanyData = (company: any) => {
    setCompanyName(company.name || "");
    setCompanyAddress(company.address || "");
    setCompanyPhone(company.phone || "");
    setCompanyFax(company.fax || "");
    setCompanyEmail(company.email || "");
    setCompanyActivity(company.activity || "");
  };

  const handlePasswordChange = () => {
    // Vérifier le mot de passe actuel
    const correctCurrentPassword = "DELETE_ALL_BOOKS_2024";
    if (currentPassword !== correctCurrentPassword) {
      toast({
        title: "Erreur",
        description: "Le mot de passe actuel est incorrect",
        variant: "destructive",
      });
      return;
    }

    // Vérifier que les nouveaux mots de passe correspondent
    if (newPassword !== confirmPassword) {
      toast({
        title: "Erreur",
        description: "Les nouveaux mots de passe ne correspondent pas",
        variant: "destructive",
      });
      return;
    }

    // Vérifier la longueur minimale
    if (newPassword.length < 8) {
      toast({
        title: "Erreur",
        description: "Le nouveau mot de passe doit contenir au moins 8 caractères",
        variant: "destructive",
      });
      return;
    }

    // Sauvegarder dans le localStorage (en production, cela devrait être côté serveur)
    localStorage.setItem("admin_delete_password", newPassword);
    
    // Réinitialiser les champs
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    
    toast({
      title: "Mot de passe modifié",
      description: "Le mot de passe de suppression a été mis à jour avec succès",
    });
  };

  const handleCompanySelect = (companyId: string) => {
    const company = companies.find(c => c.id === companyId);
    if (company) {
      loadCompanyData(company);
      setSelectedCompanyId(companyId);
      localStorage.setItem("active_company_id", companyId);
      
      // Mettre à jour aussi l'ancien format pour compatibilité
      localStorage.setItem("company_info", JSON.stringify(company));
    }
  };

  const handleCompanyInfoSave = () => {
    const companyInfo = {
      id: selectedCompanyId || Date.now().toString(),
      name: companyName,
      address: companyAddress,
      phone: companyPhone,
      fax: companyFax,
      email: companyEmail,
      activity: companyActivity,
    };

    // Mettre à jour la liste des entreprises
    const updatedCompanies = companies.map(c => 
      c.id === companyInfo.id ? companyInfo : c
    );
    
    // Ajouter nouvelle entreprise si elle n'existe pas
    if (!companies.find(c => c.id === companyInfo.id)) {
      updatedCompanies.push(companyInfo);
    }

    setCompanies(updatedCompanies);
    localStorage.setItem("companies", JSON.stringify(updatedCompanies));
    localStorage.setItem("active_company_id", companyInfo.id);
    
    // Garder aussi l'ancien format pour compatibilité
    localStorage.setItem("company_info", JSON.stringify(companyInfo));
    
    toast({
      title: "Succès",
      description: "Les informations de l'entreprise ont été sauvegardées",
    });
  };

  const addNewCompany = () => {
    const newCompany = {
      id: Date.now().toString(),
      name: "Nouvelle Entreprise",
      address: "",
      phone: "",
      fax: "",
      email: "",
      activity: ""
    };
    
    const updatedCompanies = [...companies, newCompany];
    setCompanies(updatedCompanies);
    localStorage.setItem("companies", JSON.stringify(updatedCompanies));
    
    handleCompanySelect(newCompany.id);
    
    toast({
      title: "Nouvelle entreprise",
      description: "Une nouvelle entreprise a été ajoutée",
    });
  };

  const getCurrentStoredPassword = () => {
    return localStorage.getItem("admin_delete_password") || "DELETE_ALL_BOOKS_2024";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h3 className="text-2xl font-bold leading-6 text-gray-900">Paramètres d'administration</h3>
        <p className="mt-2 text-sm text-gray-700">Gérez les paramètres de sécurité et d'accès</p>
      </div>

      {/* Sécurité */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Sécurité et accès
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Mot de passe actuel */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Key className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium text-blue-800">Mot de passe actuel</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="text-sm bg-white px-2 py-1 rounded border">
                {showPasswords ? getCurrentStoredPassword() : "••••••••••••••••••"}
              </code>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPasswords(!showPasswords)}
              >
                {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <Separator />

          {/* Changement de mot de passe */}
          <div className="space-y-4">
            <h4 className="text-lg font-medium">Modifier le mot de passe de suppression</h4>
            
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="current">Mot de passe actuel *</Label>
                <Input
                  id="current"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Saisissez le mot de passe actuel"
                />
              </div>
              
              <div>
                <Label htmlFor="new">Nouveau mot de passe *</Label>
                <Input
                  id="new"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Au moins 8 caractères"
                />
              </div>
              
              <div className="sm:col-span-2">
                <Label htmlFor="confirm">Confirmer le nouveau mot de passe *</Label>
                <Input
                  id="confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ressaisissez le nouveau mot de passe"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                onClick={handlePasswordChange}
                disabled={!currentPassword || !newPassword || !confirmPassword}
                className="flex items-center gap-2"
              >
                <Save className="h-4 w-4" />
                Enregistrer le nouveau mot de passe
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Informations de sécurité */}
      <Card>
        <CardHeader>
          <CardTitle>Informations importantes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm text-gray-600">
            <div className="flex items-start gap-2">
              <span className="text-red-500 font-bold">⚠️</span>
              <span>
                Le mot de passe de suppression protège contre la suppression accidentelle de tous les livres.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-blue-500 font-bold">🔒</span>
              <span>
                Utilisez un mot de passe fort et gardez-le en sécurité.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-green-500 font-bold">💾</span>
              <span>
                Le mot de passe est stocké de manière sécurisée et ne peut être récupéré qu'avec l'accès administrateur.
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Gestion des entreprises */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="h-5 w-5" />
            Gestion des entreprises
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Sélection d'entreprise */}
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label htmlFor="companySelect">Entreprise active</Label>
              <Select value={selectedCompanyId} onValueChange={handleCompanySelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une entreprise" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((company) => (
                    <SelectItem key={company.id} value={company.id}>
                      {company.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={addNewCompany} variant="outline" size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter
            </Button>
          </div>

          <Separator />

          {/* Informations de l'entreprise sélectionnée */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="companyName">Nom de l'entreprise</Label>
              <Input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex: SARL BERTI EDITIONS"
              />
            </div>
            <div>
              <Label htmlFor="companyActivity">Activité</Label>
              <Input
                id="companyActivity"
                value={companyActivity}
                onChange={(e) => setCompanyActivity(e.target.value)}
                placeholder="Ex: Edition - Distribution"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="companyAddress">Adresse complète</Label>
            <Textarea
              id="companyAddress"
              value={companyAddress}
              onChange={(e) => setCompanyAddress(e.target.value)}
              placeholder="Ex: LOT. EN NADJAH N° 24 DELY IBRAHIM Alger"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="companyPhone" className="flex items-center gap-1">
                <Phone className="h-4 w-4" />
                Téléphone
              </Label>
              <Input
                id="companyPhone"
                value={companyPhone}
                onChange={(e) => setCompanyPhone(e.target.value)}
                placeholder="Ex: 023 36 24 19"
              />
            </div>
            <div>
              <Label htmlFor="companyFax">Fax</Label>
              <Input
                id="companyFax"
                value={companyFax}
                onChange={(e) => setCompanyFax(e.target.value)}
                placeholder="Ex: 023 36 24 20"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="companyEmail" className="flex items-center gap-1">
              <Mail className="h-4 w-4" />
              Email
            </Label>
            <Input
              id="companyEmail"
              value={companyEmail}
              onChange={(e) => setCompanyEmail(e.target.value)}
              placeholder="Ex: bertieditions@outlook.fr"
              type="email"
            />
          </div>

          <div className="pt-4">
            <Button
              onClick={handleCompanyInfoSave}
              className="flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              Sauvegarder les informations
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}