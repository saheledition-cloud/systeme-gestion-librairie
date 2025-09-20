import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Dashboard from "@/pages/dashboard";
import Inventory from "@/pages/inventory";
import BookForm from "@/pages/book-form";
import Invoices from "@/pages/invoices";
import Proformas from "@/pages/proformas";
import InvoiceForm from "@/pages/invoice-form";
import ProformaEdit from "@/pages/proforma-edit";
import BookSelector from "@/pages/book-selector";
import CustomerBookSelector from "@/pages/customer-book-selector-fixed";
import Customers from "@/pages/customers";
import CustomerForm from "@/pages/customer-form";
import AdminSettings from "@/pages/admin-settings";
import BackupSettings from "@/pages/backup-settings";
import Sidebar from "@/components/sidebar";
import MobileNav from "@/components/mobile-nav";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <div className="min-h-full">
      <Sidebar />
      <MobileNav />
      
      <main className="lg:pl-72">
        <div className="px-4 py-6 sm:px-6 lg:px-8">
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/inventory" component={Inventory} />
            <Route path="/books/new" component={BookForm} />
            <Route path="/books/edit/:id" component={BookForm} />
            <Route path="/invoices" component={Invoices} />
            <Route path="/invoices/new" component={InvoiceForm} />
            <Route path="/invoices/edit/:id" component={InvoiceForm} />
            <Route path="/proformas" component={Proformas} />
            <Route path="/proformas/new" component={CustomerBookSelector} />
            <Route path="/proformas/:id" component={ProformaEdit} />
            <Route path="/proformas/edit/:id" component={ProformaEdit} />
            <Route path="/customers" component={Customers} />
            <Route path="/customers/new" component={CustomerForm} />
            <Route path="/customers/edit/:id" component={CustomerForm} />
            <Route path="/admin" component={AdminSettings} />
            <Route path="/backup" component={BackupSettings} />
            <Route component={NotFound} />
          </Switch>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
