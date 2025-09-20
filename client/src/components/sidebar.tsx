import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { BookOpen, BarChart3, Plus, FileText, Users, Settings, ShoppingCart, Shield, Download } from "lucide-react";

const navigation = [
  { name: "Tableau de bord", href: "/", icon: BarChart3 },
  { name: "Inventaire", href: "/inventory", icon: BookOpen },
  { name: "Ajouter un livre", href: "/books/new", icon: Plus },
  { name: "Clients", href: "/customers", icon: Users },
  { name: "+ Client + Livres", href: "/proformas/new", icon: ShoppingCart },
  { name: "Proformas", href: "/proformas", icon: FileText },
  { name: "Factures", href: "/invoices", icon: FileText },
  { name: "Sauvegarde", href: "/backup", icon: Download },
  { name: "Administration", href: "/admin", icon: Shield },
  { name: "Paramètres", href: "/settings", icon: Settings },
];

export default function Sidebar() {
  const [location, setLocation] = useLocation();

  return (
    <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col">
      <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-gray-200 bg-white px-6 pb-4">
        <div className="flex h-16 shrink-0 items-center">
          <BookOpen className="text-primary text-2xl mr-3" />
          <h1 className="text-xl font-bold text-gray-900">Gestion Livres</h1>
        </div>
        <nav className="flex flex-1 flex-col">
          <ul role="list" className="flex flex-1 flex-col gap-y-7">
            <li>
              <ul role="list" className="-mx-2 space-y-1">
                {navigation.map((item) => {
                  const isActive = location === item.href;
                  return (
                    <li key={item.name}>
                      <button
                        onClick={() => setLocation(item.href)}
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
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
