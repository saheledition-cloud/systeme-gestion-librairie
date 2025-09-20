import { Card, CardContent } from "@/components/ui/card";
import { BookOpen, Euro, AlertTriangle, XCircle } from "lucide-react";
import type { BookStats } from "@shared/schema";

interface StatsCardsProps {
  stats?: BookStats;
  isLoading: boolean;
}

export default function StatsCards({ stats, isLoading }: StatsCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5">
              <div className="animate-pulse">
                <div className="h-8 w-8 bg-gray-200 rounded mb-3"></div>
                <div className="h-4 bg-gray-200 rounded w-24 mb-2"></div>
                <div className="h-8 bg-gray-200 rounded w-16"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const formatValue = (value: number) => {
    return new Intl.NumberFormat('fr-FR').format(value) + ' DA';
  };

  const statsData = [
    {
      title: "Valeur Totale",
      value: stats?.totalValue || 0,
      icon: Euro,
      iconColor: "text-green-500",
      format: formatValue,
      highlight: true,
    },
    {
      title: "Total Livres",
      value: stats?.totalBooks || 0,
      icon: BookOpen,
      iconColor: "text-primary",
      format: (value: number) => value.toLocaleString('fr-FR'),
    },
    {
      title: "Stock Faible",
      subtitle: "< 3 exemplaires",
      value: stats?.lowStock || 0,
      icon: AlertTriangle,
      iconColor: "text-orange-500",
      format: (value: number) => value.toLocaleString('fr-FR'),
    },
    {
      title: "Rupture Stock",
      value: stats?.outOfStock || 0,
      icon: XCircle,
      iconColor: "text-red-500",
      format: (value: number) => value.toLocaleString('fr-FR'),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {statsData.map((stat) => (
        <Card key={stat.title} className={`overflow-hidden shadow-sm border ${
          stat.highlight 
            ? "bg-gradient-to-br from-green-50 to-emerald-50 border-green-200 ring-2 ring-green-100" 
            : "bg-white border-gray-200"
        }`}>
          <CardContent className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <stat.icon className={`h-8 w-8 ${stat.iconColor}`} />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className={`text-sm font-medium truncate ${
                    stat.highlight ? "text-green-700" : "text-gray-500"
                  }`}>
                    {stat.title}
                    {stat.subtitle && (
                      <div className="text-xs text-gray-400 font-normal">
                        {stat.subtitle}
                      </div>
                    )}
                  </dt>
                  <dd className={`font-bold ${
                    stat.highlight 
                      ? "text-4xl text-green-800 drop-shadow-sm" 
                      : "text-3xl text-gray-900"
                  }`}>
                    {stat.format(stat.value)}
                  </dd>
                  {stat.highlight && (
                    <div className="text-xs text-green-600 font-medium mt-1">
                      Valeur totale du stock
                    </div>
                  )}
                </dl>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
