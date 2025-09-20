import { useState, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { ArrowLeft, Save } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Invoice } from "@shared/schema";

const editProformaSchema = z.object({
  customerName: z.string().min(1, "Nom du client requis"),
  customerAddress: z.string().optional(),
  customerPhone: z.string().optional(),
  customerEmail: z.string().email().optional().or(z.literal("")),
  status: z.enum(["draft", "sent", "accepted", "cancelled"]),
  notes: z.string().optional(),
});

type EditProformaFormData = z.infer<typeof editProformaSchema>;

export default function ProformaEdit() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/proformas/edit/:id");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const proformaId = params?.id ? parseInt(params.id) : null;

  // Récupérer les données du proforma
  const { data: proforma, isLoading } = useQuery({
    queryKey: ["/api/invoices", proformaId],
    queryFn: async () => {
      if (!proformaId) throw new Error("ID proforma manquant");
      const response = await fetch(`/api/invoices/${proformaId}`);
      if (!response.ok) throw new Error("Proforma non trouvé");
      return response.json();
    },
    enabled: !!proformaId,
  });

  const form = useForm<EditProformaFormData>({
    resolver: zodResolver(editProformaSchema),
    defaultValues: {
      customerName: "",
      customerAddress: "",
      customerPhone: "",
      customerEmail: "",
      status: "draft",
      notes: "",
    },
  });

  // Remplir le formulaire quand les données arrivent
  useEffect(() => {
    if (proforma) {
      form.reset({
        customerName: proforma.customerName || "",
        customerAddress: proforma.customerAddress || "",
        customerPhone: proforma.customerPhone || "",
        customerEmail: proforma.customerEmail || "",
        status: proforma.status || "draft",
        notes: proforma.notes || "",
      });
    }
  }, [proforma, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: EditProformaFormData) => {
      if (!proformaId) throw new Error("ID proforma manquant");
      const response = await apiRequest("PATCH", `/api/invoices/${proformaId}`, data);
      if (!response.ok) throw new Error("Erreur lors de la mise à jour");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Proforma mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setLocation("/proformas");
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EditProformaFormData) => {
    updateMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => setLocation("/proformas")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <h1 className="text-2xl font-bold">Chargement...</h1>
        </div>
      </div>
    );
  }

  if (!proforma) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => setLocation("/proformas")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <h1 className="text-2xl font-bold">Proforma non trouvé</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => setLocation("/proformas")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Modifier le proforma #{proforma.id}</h1>
          <p className="text-gray-600">Date: {new Date(proforma.date).toLocaleDateString('fr-FR')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Formulaire d'édition */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Informations du proforma</CardTitle>
              <CardDescription>
                Modifiez les informations du client et le statut du proforma
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="customerName">Nom du client *</Label>
                    <Input
                      id="customerName"
                      {...form.register("customerName")}
                      placeholder="Nom du client"
                    />
                    {form.formState.errors.customerName && (
                      <p className="text-sm text-red-600 mt-1">
                        {form.formState.errors.customerName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="status">Statut</Label>
                    <Select
                      value={form.watch("status")}
                      onValueChange={(value) => form.setValue("status", value as any)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner le statut" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Brouillon</SelectItem>
                        <SelectItem value="sent">Envoyé</SelectItem>
                        <SelectItem value="accepted">Accepté</SelectItem>
                        <SelectItem value="cancelled">Annulé</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="customerAddress">Adresse du client</Label>
                  <Textarea
                    id="customerAddress"
                    {...form.register("customerAddress")}
                    placeholder="Adresse complète du client"
                    rows={2}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="customerPhone">Téléphone</Label>
                    <Input
                      id="customerPhone"
                      {...form.register("customerPhone")}
                      placeholder="Numéro de téléphone"
                    />
                  </div>

                  <div>
                    <Label htmlFor="customerEmail">Email</Label>
                    <Input
                      id="customerEmail"
                      type="email"
                      {...form.register("customerEmail")}
                      placeholder="Adresse email"
                    />
                    {form.formState.errors.customerEmail && (
                      <p className="text-sm text-red-600 mt-1">
                        {form.formState.errors.customerEmail.message}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    {...form.register("notes")}
                    placeholder="Notes additionnelles"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2 pt-4">
                  <Button 
                    type="submit" 
                    disabled={updateMutation.isPending}
                    className="flex-1"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {updateMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setLocation("/proformas")}
                    className="flex-1"
                  >
                    Annuler
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Résumé du proforma */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Résumé</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-gray-600">Total HT</p>
                <p className="text-lg font-semibold">{formatNumber(proforma.subtotal)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">TVA (9%)</p>
                <p className="text-lg font-semibold">{formatNumber(proforma.tax)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Remise</p>
                <p className="text-lg font-semibold">{formatNumber(proforma.discount)}</p>
              </div>
              <hr />
              <div>
                <p className="text-sm text-gray-600">Total TTC</p>
                <p className="text-xl font-bold text-green-600">{formatNumber(proforma.total)}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}