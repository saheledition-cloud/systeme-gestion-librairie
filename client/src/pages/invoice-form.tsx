import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { insertInvoiceSchema, type InsertInvoice, type Book, type Invoice } from "@shared/schema";
import { Save, ArrowLeft, Plus, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { z } from "zod";

const invoiceFormSchema = insertInvoiceSchema.extend({
  items: z.array(z.object({
    bookId: z.number(),
    quantity: z.number().min(1),
    unitPrice: z.string(),
    totalPrice: z.string(),
  })).optional(),
});

type InvoiceFormData = z.infer<typeof invoiceFormSchema>;

export default function InvoiceForm() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const invoiceId = params.id ? parseInt(params.id) : null;
  const isEditing = !!invoiceId;
  
  // Get invoice type from URL
  const isProforma = window.location.pathname.includes('/proformas');
  const documentType = isProforma ? 'proforma' : 'invoice';
  
  const { data: books } = useQuery<Book[]>({
    queryKey: ["/api/books"],
  });

  const { data: invoice, isLoading } = useQuery<Invoice>({
    queryKey: ["/api/invoices", invoiceId],
    queryFn: async () => {
      if (!invoiceId) return null;
      const response = await fetch(`/api/invoices/${invoiceId}`);
      if (!response.ok) throw new Error("Failed to fetch invoice");
      return response.json();
    },
    enabled: !!invoiceId,
  });

  const form = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      type: documentType,
      clientName: "",
      clientAddress: "",
      clientPhone: "",
      clientEmail: "",
      subtotal: "0.00",
      discountRate: "0.00",
      discountAmount: "0.00",
      taxRate: "9.00",
      taxAmount: "0.00",
      totalAmount: "0.00",
      status: "draft",
      notes: "",
      items: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const watchItems = form.watch("items");
  const watchDiscountRate = form.watch("discountRate");
  const watchTaxRate = form.watch("taxRate");

  // Calculate totals when items, discount, or tax change
  useEffect(() => {
    // Calculate subtotal
    const subtotal = (watchItems || []).reduce((sum, item) => {
      return sum + parseFloat(item.totalPrice || "0");
    }, 0);
    
    // Calculate discount amount
    const discountRate = parseFloat(watchDiscountRate || "0");
    const discountAmount = (subtotal * discountRate) / 100;
    
    // Calculate tax amount (after discount)
    const taxableAmount = subtotal - discountAmount;
    const taxRate = parseFloat(watchTaxRate || "9");
    const taxAmount = (taxableAmount * taxRate) / 100;
    
    // Calculate total
    const total = taxableAmount + taxAmount;
    
    // Update form values only if they've changed
    const currentSubtotal = form.getValues("subtotal");
    const currentDiscountAmount = form.getValues("discountAmount");
    const currentTaxAmount = form.getValues("taxAmount");
    const currentTotal = form.getValues("totalAmount");
    
    if (currentSubtotal !== subtotal.toFixed(2)) {
      form.setValue("subtotal", subtotal.toFixed(2));
    }
    if (currentDiscountAmount !== discountAmount.toFixed(2)) {
      form.setValue("discountAmount", discountAmount.toFixed(2));
    }
    if (currentTaxAmount !== taxAmount.toFixed(2)) {
      form.setValue("taxAmount", taxAmount.toFixed(2));
    }
    if (currentTotal !== total.toFixed(2)) {
      form.setValue("totalAmount", total.toFixed(2));
    }
  }, [watchItems, watchDiscountRate, watchTaxRate, form]);

  const createMutation = useMutation({
    mutationFn: async (data: InvoiceFormData) => {
      const { items, ...invoiceData } = data;
      return apiRequest("POST", "/api/invoices", { ...invoiceData, items });
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: `${isProforma ? 'Proforma' : 'Facture'} créé(e) avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setLocation(isProforma ? "/proformas" : "/invoices");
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
    mutationFn: async (data: InvoiceFormData) => {
      if (!invoiceId) throw new Error("No invoice ID");
      const { items, ...invoiceData } = data;
      return apiRequest("PUT", `/api/invoices/${invoiceId}`, invoiceData);
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: `${isProforma ? 'Proforma' : 'Facture'} modifié(e) avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setLocation(isProforma ? "/proformas" : "/invoices");
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (invoice) {
      form.reset({
        type: invoice.type,
        clientName: invoice.clientName,
        clientAddress: invoice.clientAddress || "",
        clientPhone: invoice.clientPhone || "",
        clientEmail: invoice.clientEmail || "",
        totalAmount: invoice.totalAmount,
        status: invoice.status,
        notes: invoice.notes || "",
        items: [],
      });
    }
  }, [invoice, form]);

  const onSubmit = (data: InvoiceFormData) => {
    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const addItem = () => {
    append({
      bookId: 0,
      quantity: 1,
      unitPrice: "0.00",
      totalPrice: "0.00",
    });
  };

  const updateItemTotal = (index: number) => {
    const quantity = form.watch(`items.${index}.quantity`);
    const bookId = form.watch(`items.${index}.bookId`);
    const unitPrice = parseFloat(form.watch(`items.${index}.unitPrice`) || "0");
    
    // Vérifier le stock disponible
    if (bookId && quantity > 0) {
      const book = books?.find(b => b.id === bookId);
      if (book && quantity > book.quantity) {
        toast({
          title: "Stock insuffisant",
          description: `Seulement ${book.quantity} exemplaire(s) disponible(s) pour "${book.title}"`,
          variant: "destructive",
        });
        // Réinitialiser à la quantité maximale disponible
        form.setValue(`items.${index}.quantity`, book.quantity);
        return;
      }
    }
    
    const total = (quantity * unitPrice).toFixed(2);
    form.setValue(`items.${index}.totalPrice`, total);
    
    // Force recalculation of totals
    setTimeout(() => {
      form.trigger("items");
    }, 0);
  };

  const selectBook = (index: number, bookId: number) => {
    const book = books?.find(b => b.id === bookId);
    if (book) {
      form.setValue(`items.${index}.bookId`, bookId);
      form.setValue(`items.${index}.unitPrice`, book.price);
      updateItemTotal(index);
      
      // Force recalculation of totals
      setTimeout(() => {
        form.trigger("items");
      }, 0);
    }
  };

  if (isLoading && isEditing) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-2/3"></div>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-200 rounded animate-pulse"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => setLocation(isProforma ? "/proformas" : "/invoices")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <div>
          <h3 className="text-2xl font-bold leading-6 text-gray-900">
            {isEditing 
              ? `Modifier ${isProforma ? 'le proforma' : 'la facture'}` 
              : `Créer ${isProforma ? 'un nouveau proforma' : 'une nouvelle facture'}`
            }
          </h3>
          <p className="mt-2 max-w-4xl text-sm text-gray-500">
            {isEditing 
              ? `Modifiez les informations ${isProforma ? 'du proforma' : 'de la facture'}`
              : `Remplissez les informations ${isProforma ? 'du proforma' : 'de la facture'}`
            }
          </p>
        </div>
      </div>

      {/* Form */}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Client Information */}
          <Card>
            <CardHeader>
              <CardTitle>Informations client</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
                <div className="sm:col-span-3">
                  <FormField
                    control={form.control}
                    name="clientName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom du client *</FormLabel>
                        <FormControl>
                          <Input placeholder="Nom de l'entreprise ou du client" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-3">
                  <FormField
                    control={form.control}
                    name="clientEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input 
                            type="email" 
                            placeholder="client@example.com" 
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-3">
                  <FormField
                    control={form.control}
                    name="clientPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Téléphone</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="+213 XXX XXX XXX" 
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-3">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Statut</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner un statut" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="draft">Brouillon</SelectItem>
                            <SelectItem value="sent">Envoyé</SelectItem>
                            {isProforma ? (
                              <SelectItem value="accepted">Accepté</SelectItem>
                            ) : (
                              <SelectItem value="paid">Payé</SelectItem>
                            )}
                            <SelectItem value="cancelled">Annulé</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Discount and Tax Section */}
                <div className="sm:col-span-3">
                  <FormField
                    control={form.control}
                    name="discountRate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Taux de remise (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            placeholder="0.00"
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-3">
                  <FormField
                    control={form.control}
                    name="taxRate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Taux de TVA (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            readOnly
                            className="bg-gray-50 dark:bg-gray-800"
                            value="9.00"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="sm:col-span-6">
                  <FormField
                    control={form.control}
                    name="clientAddress"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Adresse</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Adresse complète du client"
                            className="resize-none"
                            rows={3}
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Items */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Articles</CardTitle>
                <Button type="button" onClick={addItem} size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  Ajouter un article
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {fields.length > 0 ? (
                <div className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Livre</TableHead>
                        <TableHead>Quantité</TableHead>
                        <TableHead>Prix unitaire (DA)</TableHead>
                        <TableHead>Total (DA)</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fields.map((field, index) => (
                        <TableRow key={field.id}>
                          <TableCell>
                            <Select 
                              onValueChange={(value) => selectBook(index, parseInt(value))}
                              value={form.watch(`items.${index}.bookId`)?.toString() || ""}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Sélectionner un livre" />
                              </SelectTrigger>
                              <SelectContent>
                                {books?.map((book) => (
                                  <SelectItem key={book.id} value={book.id.toString()}>
                                    {book.title} - {book.author}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="1"
                              {...form.register(`items.${index}.quantity`, { 
                                valueAsNumber: true,
                                onChange: () => updateItemTotal(index)
                              })}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              {...form.register(`items.${index}.unitPrice`, {
                                onChange: () => updateItemTotal(index)
                              })}
                            />
                          </TableCell>
                          <TableCell>
                            <span className="font-medium">
                              {form.watch(`items.${index}.totalPrice`) || "0.00"} DA
                            </span>
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => remove(index)}
                            >
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  
                  <div className="flex justify-end">
                    <div className="text-right space-y-2 min-w-[300px]">
                      <div className="flex justify-between">
                        <span>Sous-total:</span>
                        <span>{formatCurrency(parseFloat(form.watch("subtotal") || "0"))}</span>
                      </div>
                      {parseFloat(form.watch("discountRate") || "0") > 0 && (
                        <div className="flex justify-between text-red-600">
                          <span>Remise ({form.watch("discountRate")}%):</span>
                          <span>-{formatCurrency(parseFloat(form.watch("discountAmount") || "0"))}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>TVA ({form.watch("taxRate")}%):</span>
                        <span>{formatCurrency(parseFloat(form.watch("taxAmount") || "0"))}</span>
                      </div>
                      <div className="border-t pt-2">
                        <div className="flex justify-between text-lg font-semibold">
                          <span>Total:</span>
                          <span>{formatCurrency(parseFloat(form.watch("totalAmount") || "0"))}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  Aucun article ajouté. Cliquez sur "Ajouter un article" pour commencer.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea 
                        placeholder="Notes ou commentaires supplémentaires"
                        className="resize-none"
                        rows={4}
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setLocation(isProforma ? "/proformas" : "/invoices")}
            >
              Annuler
            </Button>
            <Button 
              type="submit" 
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              <Save className="mr-2 h-4 w-4" />
              {createMutation.isPending || updateMutation.isPending 
                ? "Enregistrement..." 
                : "Enregistrer"
              }
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}