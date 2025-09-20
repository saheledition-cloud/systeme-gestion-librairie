import { useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save, User } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { insertCustomerSchema } from "@shared/schema";
import type { Customer, InsertCustomer } from "@shared/schema";

const customerFormSchema = insertCustomerSchema.extend({
  email: z.string().email("Email invalide").optional().or(z.literal("")),
});

type CustomerFormData = z.infer<typeof customerFormSchema>;

export default function CustomerForm() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/customers/edit/:id");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const customerId = params?.id ? parseInt(params.id) : null;
  const isEdit = !!customerId;

  // Récupérer les données du client pour l'édition
  const { data: customer, isLoading } = useQuery({
    queryKey: ["/api/customers", customerId],
    queryFn: async () => {
      if (!customerId) return null;
      const response = await fetch(`/api/customers/${customerId}`);
      if (!response.ok) throw new Error("Client non trouvé");
      return response.json();
    },
    enabled: !!customerId,
  });

  const form = useForm<CustomerFormData>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      name: "",
      address: "",
      phone: "",
      email: "",
      notes: "",
    },
  });

  // Remplir le formulaire lors de l'édition
  useEffect(() => {
    if (customer && isEdit) {
      form.reset({
        name: customer.name || "",
        address: customer.address || "",
        phone: customer.phone || "",
        email: customer.email || "",
        notes: customer.notes || "",
      });
    }
  }, [customer, isEdit, form]);

  const createMutation = useMutation({
    mutationFn: async (data: CustomerFormData) => {
      const response = await apiRequest("POST", "/api/customers", data);
      if (!response.ok) throw new Error("Erreur lors de la création");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Client créé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      setLocation("/customers");
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: CustomerFormData) => {
      if (!customerId) throw new Error("ID client manquant");
      const response = await apiRequest("PATCH", `/api/customers/${customerId}`, data);
      if (!response.ok) throw new Error("Erreur lors de la mise à jour");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Client mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      setLocation("/customers");
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CustomerFormData) => {
    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => setLocation("/customers")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
          <h1 className="text-2xl font-bold">Chargement...</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => setLocation("/customers")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <div>
          <h1 className="text-2xl font-bold">
            {isEdit ? `Modifier le client` : "Nouveau client"}
          </h1>
          <p className="text-gray-600">
            {isEdit ? "Modifiez les informations du client" : "Ajoutez un nouveau client à votre base de données"}
          </p>
        </div>
      </div>

      {/* Form */}
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Informations du client
          </CardTitle>
          <CardDescription>
            Remplissez les informations du client. Les champs marqués d'un * sont obligatoires.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="name">Nom du client *</Label>
              <Input
                id="name"
                {...form.register("name")}
                placeholder="Nom complet du client"
              />
              {form.formState.errors.name && (
                <p className="text-sm text-red-600 mt-1">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="address">Adresse</Label>
              <Textarea
                id="address"
                {...form.register("address")}
                placeholder="Adresse complète du client"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="phone">Téléphone</Label>
                <Input
                  id="phone"
                  {...form.register("phone")}
                  placeholder="Numéro de téléphone"
                />
              </div>

              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...form.register("email")}
                  placeholder="Adresse email"
                />
                {form.formState.errors.email && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                {...form.register("notes")}
                placeholder="Notes additionnelles sur le client"
                rows={3}
              />
            </div>

            <div className="flex gap-2 pt-4">
              <Button 
                type="submit" 
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1"
              >
                <Save className="h-4 w-4 mr-2" />
                {createMutation.isPending || updateMutation.isPending 
                  ? "Sauvegarde..." 
                  : isEdit ? "Mettre à jour" : "Créer le client"
                }
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setLocation("/customers")}
                className="flex-1"
              >
                Annuler
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}