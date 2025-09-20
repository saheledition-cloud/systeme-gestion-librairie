import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Menu, BookOpen, BarChart3, Plus, FileText, Settings, Bell, Users, ShoppingCart, Shield } from "lucide-react";

const navigation = [
  { name: "Tableau de bord", href: "/", icon: BarChart3 },
  { name: "Inventaire", href: "/inventory", icon: BookOpen },
  { name: "Ajouter un livre", href: "/books/new", icon: Plus },
  { name: "Clients", href: "/customers", icon: Users },
  { name: "+ Client + Livres", href: "/proformas/new", icon: ShoppingCart },
  { name: "Proformas", href: "/proformas", icon: FileText },
  { name: "Factures", href: "/invoices", icon: FileText },
  { name: "Administration", href: "/admin", icon: Shield },
  { name: "Paramètres", href: "/settings", icon: Settings },
];

export default function MobileNav() {
  const [location, setLocation] = useLocation();
  const [open, setOpen] = useState(false);

  const handleNavigation = (href: string) => {
    setLocation(href);
    setOpen(false);
  };

  return (
    <div className="lg:hidden">
      <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-gray-200 bg-white px-4 shadow-sm sm:gap-x-6 sm:px-6">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="sm" className="-m-2.5 p-2.5">
              <Menu className="h-6 w-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72">
            <div className="flex h-16 shrink-0 items-center">
              <BookOpen className="text-primary text-2xl mr-3" />
              <h1 className="text-xl font-bold text-gray-900">Gestion Livres</h1>
            </div>
            <nav className="mt-8">
              <ul role="list" className="space-y-1">
                {navigation.map((item) => {
                  const isActive = location === item.href;
                  return (
                    <li key={item.name}>
                      <button
                        onClick={() => handleNavigation(item.href)}
                        className={cn(
                          isActive
                            ? "bg-primary/10 text-primary border-r-2 border-primary"
                            : "text-gray-700 hover:text-primary hover:bg-gray-50",
                          "group flex gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold w-full text-left"
                        )}
                      >
                        <item.icon className={cn(
                          isActive ? "text-primary" : "text-gray-400 group-hover:text-primary",
                          "h-5 w-5 shrink-0"
                        )} />
                        {item.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </SheetContent>
        </Sheet>
        
        <div className="flex-1 text-sm font-semibold leading-6 text-gray-900">
          Gestion de Stock
        </div>
        
        <Button variant="ghost" size="sm" className="-m-2.5 p-2.5">
          <Bell className="h-6 w-6 text-gray-400" />
        </Button>
      </div>
    </div>
  );
}
