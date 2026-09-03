export type TransactionType = 'INCOME' | 'EXPENSE';
export interface User {
  id: string;
  email: string;
  full_name: string;
  preferred_currency: string;
  created_at: string;
}
export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  is_system: boolean;
}
export interface Transaction {
  id: string;
  type: TransactionType;
  amount: string;
  transaction_date: string;
  merchant: string | null;
  description: string | null;
  category: Category;
  categorization_source: 'MANUAL' | 'RULE' | 'ML';
  categorization_confidence: string | null;
}
export interface Budget {
  id: string;
  category: Category | null;
  month: string;
  limit_amount: string;
  alert_threshold_percentage: number;
  spent: string;
  remaining: string;
  utilization_percentage: string;
  status: 'ON_TRACK' | 'WARNING' | 'EXCEEDED';
}
export interface Pagination<T> {
  items: T[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}
export interface Trend {
  month: string;
  income: string;
  expenses: string;
  balance: string;
}
export interface Breakdown {
  category_id: string;
  category_name: string;
  color: string;
  total: string;
}
export interface Prediction {
  available: boolean;
  target_month: string;
  predicted_expense: string | null;
  reason?: string;
  trained_rows: number;
  disclaimer: string;
}
export interface Dashboard {
  month: string;
  income: string;
  expenses: string;
  balance: string;
  budgets: Budget[];
  recent_transactions: Transaction[];
  category_breakdown: Breakdown[];
  monthly_trend: Trend[];
  prediction: Prediction;
}
