import { useShelf } from './shelf';
export type Estimate = {
  id: string;
  units: number;
  cost: number;
  at: string;
  note: string;
  state: string;
  by?: string;
};
export type Line = {
  id: string;
  name: string;
  activity: string;
  quantity: number;
  price: number;
  unit: string;
  entries: Estimate[];
};
type Ledger = { currency: string; lines: Line[] };
const empty: Ledger = { currency: 'MXN', lines: [] };
export function summary(row: Line) {
  const approved = row.entries.filter((e) => e.state === 'Aprobada');
  const units = approved.reduce((s, e) => s + e.units, 0);
  const cost = approved.reduce((s, e) => s + e.cost, 0);
  return { cost, units, earned: units * row.price, budget: row.quantity * row.price };
}
export function useFinance(id: string) {
  const state = useShelf('finance/' + id, empty);
  const format = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: state.data.currency,
  });
  const total = state.data.lines.reduce(
    (acc, row) => {
      const { budget, cost, earned } = summary(row);
      return { budget: acc.budget + budget, cost: acc.cost + cost, earned: acc.earned + earned };
    },
    { budget: 0, cost: 0, earned: 0 },
  );
  return { ...state, total, money: format.format };
}
