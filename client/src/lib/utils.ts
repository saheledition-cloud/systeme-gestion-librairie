import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return amount.toString();
}

export function formatNumber(amount: number): string {
  return amount.toString();
}

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('fr-FR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(d);
}

export function getStockStatusText(quantity: number, lowStockThreshold: number = 5): {
  text: string;
  variant: 'default' | 'secondary' | 'destructive';
} {
  if (quantity === 0) {
    return { text: "Rupture", variant: "destructive" };
  } else if (quantity <= lowStockThreshold) {
    return { text: "Stock faible", variant: "secondary" };
  } else {
    return { text: "En stock", variant: "default" };
  }
}

export function validateISBN(isbn: string): boolean {
  // Remove any hyphens or spaces
  const cleanISBN = isbn.replace(/[-\s]/g, '');
  
  // Check if it's a valid length (10 or 13 digits)
  if (!/^\d{10}$/.test(cleanISBN) && !/^\d{13}$/.test(cleanISBN)) {
    return false;
  }
  
  if (cleanISBN.length === 10) {
    return validateISBN10(cleanISBN);
  } else {
    return validateISBN13(cleanISBN);
  }
}

function validateISBN10(isbn: string): boolean {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += (10 - i) * parseInt(isbn[i]);
  }
  const checkDigit = isbn[9] === 'X' ? 10 : parseInt(isbn[9]);
  sum += checkDigit;
  return sum % 11 === 0;
}

function validateISBN13(isbn: string): boolean {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(isbn[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = parseInt(isbn[12]);
  return (10 - (sum % 10)) % 10 === checkDigit;
}
