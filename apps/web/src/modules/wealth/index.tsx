import { useEffect, useMemo, useState, type FormEvent } from "react";
import { tr, trCurrency, trDate } from "../../lib/i18n";
import { Badge, Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Progress, Skeleton } from "@life-maxxing/ui";
import { PageHeader } from "../../components/PageHeader";
import { SectionError } from "../../components/SectionError";
import { StatCard } from "../../components/StatCard";
import { useToast } from "../../app/ToastProvider";
import type { ModuleDefinition } from "../types";
import {
  useCreateAccount,
  useCreateHolding,
  useCreateSnapshot,
  useCreateTransaction,
  useDeleteAccount,
  useDeleteHolding,
  useDeleteSnapshot,
  useDeleteTransaction,
  useUpdateAccount,
  useUpdateHolding,
  useUpdateSnapshot,
  useUpdateTransaction,
  useWealthAccounts,
  useWealthHoldings,
  useWealthSnapshots,
  useWealthSummary,
  useWealthTransactions,
  type WealthAccount,
  type WealthHolding,
  type WealthSnapshot,
  type WealthTransaction,
} from "./api";

function fmtMoney(value: number | null | undefined, currency = "USD") {
  return trCurrency(value, currency);
}

function WealthWidget() {
  const summary = useWealthSummary();
  const netWorth = summary.data?.data.netWorth ?? null;
  const currency = summary.data?.data.currency ?? "USD";
  if (summary.isError) {
    return <Card><SectionError message={tr("Could not load net worth.")} onRetry={() => void summary.refetch()} /></Card>;
  }
  return (
    <Card>
      <StatCard
        label={tr("Net worth")}
        value={fmtMoney(netWorth, currency)}
        delta={netWorth == null ? tr("Add snapshot") : tr("Latest snapshot")}
        accent="brass"
        loading={summary.isLoading}
      />
    </Card>
  );
}

function AllocationChart({ accounts, holdings }: { accounts: { name: string; balance: number }[]; holdings: { symbol: string; quantity: number; costBasis?: number | null }[] }) {
  const items = useMemo(() => {
    const acc = accounts.map((a) => ({ label: a.name, value: Math.max(0, a.balance) }));
    const hold = holdings.map((h) => ({ label: h.symbol, value: Math.max(0, h.quantity * (h.costBasis ?? 0)) }));
    const merged = [...acc, ...hold].filter((i) => i.value > 0);
    const total = merged.reduce((s, i) => s + i.value, 0);
    return { merged: merged.sort((a, b) => b.value - a.value).slice(0, 6), total };
  }, [accounts, holdings]);

  if (items.total <= 0) {
    return <p className="text-sm text-limestone">{tr("Add account balances or holdings with cost basis to see allocation.")}</p>;
  }

  const colors = ["bg-brass/70", "bg-sage/70", "bg-blue/70", "bg-champagne/70", "bg-olive/70", "bg-terracotta/70"];
  return (
    <div className="section-stack">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-line/50 border border-line">
        {items.merged.map((i, idx) => (
          <div key={i.label} className={colors[idx % colors.length]} style={{ width: `${(i.value / items.total) * 100}%` }} title={`${i.label}: ${Math.round((i.value / items.total) * 100)}%`} />
        ))}
      </div>
      <div className="form-grid">
        {items.merged.map((i, idx) => (
          <div key={i.label} className="flex items-center justify-between text-sm border border-line rounded-[8px] px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`h-2 w-2 rounded-full ${colors[idx % colors.length]}`} aria-hidden />
              <span className="truncate text-limestone">{i.label}</span>
            </div>
            <span className="font-mono tabular-nums text-ivory ml-2">{Math.round((i.value / items.total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WealthPage() {
  const toast = useToast();
  const summary = useWealthSummary();
  const accounts = useWealthAccounts();
  const transactions = useWealthTransactions();
  const snapshots = useWealthSnapshots();
  const holdings = useWealthHoldings();

  const createAccount = useCreateAccount();
  const updateAccount = useUpdateAccount();
  const deleteAccount = useDeleteAccount();
  const createTx = useCreateTransaction();
  const updateTx = useUpdateTransaction();
  const deleteTx = useDeleteTransaction();
  const createSnap = useCreateSnapshot();
  const updateSnap = useUpdateSnapshot();
  const deleteSnap = useDeleteSnapshot();
  const createHolding = useCreateHolding();
  const updateHolding = useUpdateHolding();
  const deleteHolding = useDeleteHolding();

  const [accountName, setAccountName] = useState("");
  const [accountType, setAccountType] = useState("cash");
  const [accountBalance, setAccountBalance] = useState("0");

  const [txType, setTxType] = useState<"income" | "expense" | "transfer">("expense");
  const [txAmount, setTxAmount] = useState("");
  const [txCategory, setTxCategory] = useState("");
  const [txDesc, setTxDesc] = useState("");

  const [snapAmount, setSnapAmount] = useState("");
  const [snapDate, setSnapDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [hSymbol, setHSymbol] = useState("");
  const [hName, setHName] = useState("");
  const [hQty, setHQty] = useState("");
  const [hCost, setHCost] = useState("");

  const [editAccount, setEditAccount] = useState<WealthAccount | null>(null);
  const [editAccountDraft, setEditAccountDraft] = useState({ name: "", type: "cash", balance: "0", currency: "USD" });
  const [editTx, setEditTx] = useState<WealthTransaction | null>(null);
  const [editTxDraft, setEditTxDraft] = useState({ date: "", amount: "", currency: "USD", category: "", description: "", type: "expense" as "income" | "expense" | "transfer" });
  const [editSnap, setEditSnap] = useState<WealthSnapshot | null>(null);
  const [editSnapDraft, setEditSnapDraft] = useState({ date: "", amount: "", currency: "USD" });
  const [editHolding, setEditHolding] = useState<WealthHolding | null>(null);
  const [editHoldingDraft, setEditHoldingDraft] = useState({ symbol: "", name: "", quantity: "", costBasis: "", currency: "USD" });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (editAccount) setEditAccountDraft({ name: editAccount.name, type: editAccount.type, balance: String(editAccount.balance), currency: editAccount.currency });
  }, [editAccount]);
  useEffect(() => {
    if (editTx) setEditTxDraft({ date: new Date(editTx.date).toISOString().slice(0, 10), amount: String(editTx.amount), currency: editTx.currency, category: editTx.category ?? "", description: editTx.description ?? "", type: editTx.type });
  }, [editTx]);
  useEffect(() => {
    if (editSnap) setEditSnapDraft({ date: new Date(editSnap.date).toISOString().slice(0, 10), amount: String(editSnap.amount), currency: editSnap.currency });
  }, [editSnap]);
  useEffect(() => {
    if (editHolding) setEditHoldingDraft({ symbol: editHolding.symbol, name: editHolding.name ?? "", quantity: String(editHolding.quantity), costBasis: editHolding.costBasis == null ? "" : String(editHolding.costBasis), currency: editHolding.currency });
  }, [editHolding]);

  const currency = summary.data?.data.currency ?? "USD";
  const netWorth = summary.data?.data.netWorth ?? null;
  const income = summary.data?.data.income ?? 0;
  const expenses = summary.data?.data.expenses ?? 0;

  const recentTx = useMemo(() => (transactions.data?.data ?? []).slice(0, 10), [transactions.data]);
  const allocAccounts = useMemo(() => (accounts.data?.data ?? []).map((a) => ({ name: a.name, balance: a.balance })), [accounts.data]);
  const allocHoldings = useMemo(
    () =>
      (holdings.data?.data ?? []).map((h) => ({
        symbol: h.symbol,
        quantity: h.quantity,
        ...(h.costBasis == null ? {} : { costBasis: h.costBasis }),
      })),
    [holdings.data],
  );

  const anyError = summary.isError || accounts.isError || transactions.isError || snapshots.isError || holdings.isError;

  async function onCreateAccount(e: FormEvent) {
    e.preventDefault();
    if (!accountName.trim()) return;
    await createAccount.mutateAsync({ name: accountName.trim(), type: accountType, currency: "USD", balance: Number(accountBalance || 0) });
    toast.success(tr("Account added"));
    setAccountName(""); setAccountBalance("0");
  }
  async function onCreateTx(e: FormEvent) {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!amount || amount <= 0) return;
    await createTx.mutateAsync({ date: new Date().toISOString(), amount, currency: "USD", ...(txCategory ? { category: txCategory } : {}), ...(txDesc ? { description: txDesc } : {}), type: txType });
    toast.success(tr("Transaction added"));
    setTxAmount(""); setTxCategory(""); setTxDesc("");
  }
  async function onCreateSnap(e: FormEvent) {
    e.preventDefault();
    const amount = Number(snapAmount);
    if (Number.isNaN(amount)) return;
    await createSnap.mutateAsync({ date: new Date(snapDate).toISOString(), amount, currency: "USD" });
    toast.success(tr("Snapshot added"));
    setSnapAmount("");
  }
  async function onCreateHolding(e: FormEvent) {
    e.preventDefault();
    if (!hSymbol.trim()) return;
    const qty = Number(hQty);
    if (Number.isNaN(qty)) return;
    const cost = hCost ? Number(hCost) : undefined;
    await createHolding.mutateAsync({ symbol: hSymbol.trim(), ...(hName ? { name: hName } : {}), quantity: qty, ...(cost != null && !Number.isNaN(cost) ? { costBasis: cost } : {}), currency: "USD" });
    toast.success(tr("Holding added"));
    setHSymbol(""); setHName(""); setHQty(""); setHCost("");
  }

  async function onSaveAccount(e: FormEvent) {
    e.preventDefault();
    if (!editAccount) return;
    if (!editAccountDraft.name.trim()) { setFormError(tr("Account name is required.")); return; }
    if (Number.isNaN(Number(editAccountDraft.balance))) { setFormError(tr("Balance must be a number.")); return; }
    setFormError(null);
    await updateAccount.mutateAsync({ id: editAccount.id, name: editAccountDraft.name.trim(), type: editAccountDraft.type, currency: editAccountDraft.currency.toUpperCase(), balance: Number(editAccountDraft.balance) });
    toast.success(tr("Account updated"));
    setEditAccount(null);
  }
  async function onSaveTx(e: FormEvent) {
    e.preventDefault();
    if (!editTx) return;
    const amount = Number(editTxDraft.amount);
    if (!amount || amount <= 0) { setFormError(tr("Amount must be greater than 0.")); return; }
    setFormError(null);
    await updateTx.mutateAsync({ id: editTx.id, date: new Date(editTxDraft.date).toISOString(), amount, currency: editTxDraft.currency.toUpperCase(), category: editTxDraft.category || null, description: editTxDraft.description || null, type: editTxDraft.type });
    toast.success(tr("Transaction updated"));
    setEditTx(null);
  }
  async function onSaveSnap(e: FormEvent) {
    e.preventDefault();
    if (!editSnap) return;
    const amount = Number(editSnapDraft.amount);
    if (Number.isNaN(amount)) { setFormError(tr("Amount must be a number.")); return; }
    setFormError(null);
    await updateSnap.mutateAsync({ id: editSnap.id, date: new Date(editSnapDraft.date).toISOString(), amount, currency: editSnapDraft.currency.toUpperCase() });
    toast.success(tr("Snapshot updated"));
    setEditSnap(null);
  }
  async function onSaveHolding(e: FormEvent) {
    e.preventDefault();
    if (!editHolding) return;
    if (!editHoldingDraft.symbol.trim()) { setFormError(tr("Symbol is required.")); return; }
    const qty = Number(editHoldingDraft.quantity);
    if (Number.isNaN(qty)) { setFormError(tr("Quantity must be a number.")); return; }
    const cost = editHoldingDraft.costBasis === "" ? null : Number(editHoldingDraft.costBasis);
    if (cost != null && Number.isNaN(cost)) { setFormError(tr("Cost basis must be a number.")); return; }
    setFormError(null);
    await updateHolding.mutateAsync({ id: editHolding.id, symbol: editHoldingDraft.symbol.trim().toUpperCase(), name: editHoldingDraft.name || null, quantity: qty, costBasis: cost, currency: editHoldingDraft.currency.toUpperCase() });
    toast.success(tr("Holding updated"));
    setEditHolding(null);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={tr("Wealth")}
        title={tr("Net worth & cashflow")}
        lead={tr("Track accounts, transactions, holdings, and net worth snapshots.")}
      />

      {anyError ? (
        <SectionError
          message={tr("Some wealth data could not be loaded. Check your session/API and retry.")}
          onRetry={() => {
            void summary.refetch(); void accounts.refetch(); void transactions.refetch(); void snapshots.refetch(); void holdings.refetch();
          }}
        />
      ) : null}

      <section className="stats-grid" aria-label={tr("Wealth metrics")}>
        <StatCard label={tr("Net worth")} value={fmtMoney(netWorth, currency)} delta={summary.data?.data.netWorthDate ? tr("Latest snapshot") : "No snapshots yet"} accent="brass" loading={summary.isLoading} />
        <StatCard label={tr("Income")} value={fmtMoney(income, currency)} delta={tr("This month")} accent="brass" loading={summary.isLoading} />
        <StatCard label={tr("Expenses")} value={fmtMoney(expenses, currency)} delta={tr("This month")} accent="brass" loading={summary.isLoading} />
      </section>

      <div className="module-grid">
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Allocation")}</h2><Badge accent="brass">{tr("By value")}</Badge></div>
          {(accounts.isLoading || holdings.isLoading) ? <div className="space-y-2"><Skeleton className="h-3 w-full" /><Skeleton className="h-10 w-full" /></div> : <AllocationChart accounts={allocAccounts} holdings={allocHoldings} />}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Net worth snapshots")}</h2><Badge accent="brass">{snapshots.data?.data.length ?? 0}</Badge></div>
          <form onSubmit={onCreateSnap} className="form-grid">
            <Input type="date" value={snapDate} onChange={(e) => setSnapDate(e.target.value)} />
            <Input placeholder={tr("Amount")} value={snapAmount} onChange={(e) => setSnapAmount(e.target.value)} />
            <Button type="submit" disabled={createSnap.isPending}>{tr("Add snapshot")}</Button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-auto pr-1">
            {snapshots.isLoading ? <Skeleton className="h-14 w-full" /> : (snapshots.data?.data.length ? [...snapshots.data.data].reverse().slice(0, 8).map((s) => (
              <div key={s.id} className="border border-line rounded-[8px] px-3 py-2 flex items-center justify-between gap-2">
                <div><p className="text-xs text-limestone">{trDate(s.date)}</p><p className="font-mono tabular-nums text-sm">{fmtMoney(s.amount, s.currency)}</p></div>
                <div className="flex items-center gap-1"><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditSnap(s); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteSnap.isPending} onClick={() => void deleteSnap.mutateAsync(s.id).then(() => toast.success(tr("Snapshot deleted")))}>{tr("Delete")}</Button></div>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No snapshots yet. Add one to track net worth over time.")}</p>)}
          </div>
        </Card>
      </div>

      <div className="module-grid">
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Accounts")}</h2><Badge accent="brass">{accounts.data?.data.length ?? 0}</Badge></div>
          <form onSubmit={onCreateAccount} className="form-grid">
            <Input placeholder={tr("Name")} value={accountName} onChange={(e) => setAccountName(e.target.value)} className="form-span-all" />
            <select value={accountType} onChange={(e) => setAccountType(e.target.value)} className="ui-input">
              <option value="cash">{tr("Cash")}</option><option value="checking">{tr("Checking")}</option><option value="savings">{tr("Savings")}</option><option value="investment">{tr("Investment")}</option><option value="credit">{tr("Credit")}</option><option value="asset">{tr("Asset")}</option><option value="other">{tr("Other")}</option>
            </select>
            <Input placeholder={tr("Balance")} value={accountBalance} onChange={(e) => setAccountBalance(e.target.value)} />
            <div className="form-span-all"><Button type="submit" disabled={createAccount.isPending}>{createAccount.isPending ? tr("Adding...") : "Add account"}</Button></div>
          </form>
          <div className="space-y-2">
            {accounts.isLoading ? <Skeleton className="h-12 w-full" /> : (accounts.data?.data.length ? accounts.data.data.map((a) => (
              <div key={a.id} className="flex items-center justify-between border border-line rounded-[8px] px-3 py-2 gap-2">
                <div className="min-w-0"><p className="text-sm text-ivory truncate">{a.name}</p><p className="text-xs text-limestone">{a.type} · {a.currency}</p></div>
                <div className="flex items-center gap-2"><p className="font-mono tabular-nums text-sm">{fmtMoney(a.balance, a.currency)}</p><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditAccount(a); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteAccount.isPending} onClick={() => void deleteAccount.mutateAsync(a.id).then(() => toast.success(tr("Account deleted")))}>{tr("Delete")}</Button></div>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No accounts yet. Add one to track balances and allocation.")}</p>)}
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-xl">{tr("Add transaction")}</h2>
          <form onSubmit={onCreateTx} className="form-grid">
            <select value={txType} onChange={(e) => setTxType(e.target.value as "income" | "expense")} className="ui-input">
              <option value="expense">{tr("Expense")}</option><option value="income">{tr("Income")}</option>
            </select>
            <Input placeholder={tr("Amount")} value={txAmount} onChange={(e) => setTxAmount(e.target.value)} />
            <Input placeholder={tr("Category")} value={txCategory} onChange={(e) => setTxCategory(e.target.value)} />
            <Input placeholder={tr("Description")} value={txDesc} onChange={(e) => setTxDesc(e.target.value)} />
            <div className="form-span-all"><Button type="submit" disabled={createTx.isPending}>{createTx.isPending ? tr("Adding...") : tr("Add transaction")}</Button></div>
          </form>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h3 className="text-sm uppercase tracking-[0.12em] text-limestone/80">{tr("Recent")}</h3><Badge accent="brass">{transactions.data?.data.length ?? 0}</Badge></div>
            {transactions.isLoading ? <Skeleton className="h-12 w-full" /> : (recentTx.length ? recentTx.map((t) => (
              <div key={t.id} className="flex items-center justify-between border border-line rounded-[8px] px-3 py-2 gap-2">
                <div className="min-w-0"><p className="text-sm text-ivory truncate">{t.description || t.category || t.type}</p><p className="text-xs text-limestone">{trDate(t.date)} · {t.type}</p></div>
                <div className="flex items-center gap-2"><p className={`font-mono tabular-nums text-sm ${t.type === "income" ? "text-olive" : "text-limestone"}`}>{t.type === "income" ? "+" : "-"}{fmtMoney(t.amount, t.currency)}</p><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditTx(t); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteTx.isPending} onClick={() => void deleteTx.mutateAsync(t.id).then(() => toast.success(tr("Transaction deleted")))}>{tr("Delete")}</Button></div>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No transactions yet.")}</p>)}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Holdings")}</h2><Badge accent="brass">{holdings.data?.data.length ?? 0}</Badge></div>
        <form onSubmit={onCreateHolding} className="form-grid">
          <Input placeholder={tr("Symbol (e.g. AAPL)")} value={hSymbol} onChange={(e) => setHSymbol(e.target.value)} />
          <Input placeholder={tr("Name (optional)")} value={hName} onChange={(e) => setHName(e.target.value)} className="form-span-all" />
          <Input placeholder={tr("Quantity")} value={hQty} onChange={(e) => setHQty(e.target.value)} />
          <Input placeholder={tr("Cost basis (total)")} value={hCost} onChange={(e) => setHCost(e.target.value)} />
          <div className="form-span-all"><Button type="submit" disabled={createHolding.isPending}>{createHolding.isPending ? tr("Adding...") : "Add holding"}</Button></div>
        </form>
        <div className="space-y-2">
          {holdings.isLoading ? <Skeleton className="h-12 w-full" /> : (holdings.data?.data.length ? holdings.data.data.map((h) => {
            const est = h.costBasis != null ? h.costBasis : null;
            return (
              <div key={h.id} className="flex items-center justify-between border border-line rounded-[8px] px-3 py-2 gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-ivory truncate">{h.symbol}{h.name ? ` · ${h.name}` : ""}</p>
                  <p className="text-xs text-limestone">{tr("Qty")}<span className="font-mono tabular-nums">{h.quantity}</span>{est != null ? ` · Basis ${fmtMoney(est, h.currency)}` : ""}</p>
                </div>
                <div className="flex items-center gap-1"><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditHolding(h); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteHolding.isPending} onClick={() => void deleteHolding.mutateAsync(h.id).then(() => toast.success(tr("Holding deleted")))}>{tr("Delete")}</Button></div>
              </div>
            );
          }) : <p className="text-sm text-limestone">{tr("No holdings yet. Add positions to track allocation and investments.")}</p>)}
        </div>
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.12em] text-limestone/80">{tr("Cashflow snapshot")}</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="border border-line rounded-[8px] p-3"><p className="text-limestone">{tr("Income (month)")}</p><p className="font-mono tabular-nums text-olive mt-1">{fmtMoney(income, currency)}</p></div>
            <div className="border border-line rounded-[8px] p-3"><p className="text-limestone">{tr("Expenses (month)")}</p><p className="font-mono tabular-nums text-ivory mt-1">{fmtMoney(expenses, currency)}</p></div>
          </div>
          {(income + expenses) > 0 ? <Progress value={income} max={Math.max(income + expenses, 1)} /> : null}
        </div>
      </Card>

      <Dialog open={!!editAccount} onOpenChange={(o) => { if (!o) { setEditAccount(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr("Edit account")}</DialogTitle>
            <DialogDescription>{tr("Update account details. Changes save to your account.")}</DialogDescription>
          </DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveAccount} className="section-stack">
            <Input value={editAccountDraft.name} onChange={(e) => setEditAccountDraft((d) => ({ ...d, name: e.target.value }))} placeholder={tr("Name")} />
            <div className="form-grid">
              <select value={editAccountDraft.type} onChange={(e) => setEditAccountDraft((d) => ({ ...d, type: e.target.value }))} className="ui-input">
                <option value="cash">{tr("Cash")}</option><option value="checking">{tr("Checking")}</option><option value="savings">{tr("Savings")}</option><option value="investment">{tr("Investment")}</option><option value="credit">{tr("Credit")}</option><option value="loan">{tr("Loan")}</option><option value="asset">{tr("Asset")}</option><option value="other">{tr("Other")}</option>
              </select>
              <Input value={editAccountDraft.currency} onChange={(e) => setEditAccountDraft((d) => ({ ...d, currency: e.target.value }))} placeholder={tr("Currency")} />
            </div>
            <Input value={editAccountDraft.balance} onChange={(e) => setEditAccountDraft((d) => ({ ...d, balance: e.target.value }))} placeholder={tr("Balance")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditAccount(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateAccount.isPending}>{updateAccount.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editSnap} onOpenChange={(o) => { if (!o) { setEditSnap(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit snapshot")}</DialogTitle><DialogDescription>{tr("Update net worth snapshot values.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveSnap} className="section-stack">
            <Input type="date" value={editSnapDraft.date} onChange={(e) => setEditSnapDraft((d) => ({ ...d, date: e.target.value }))} />
            <Input value={editSnapDraft.amount} onChange={(e) => setEditSnapDraft((d) => ({ ...d, amount: e.target.value }))} placeholder={tr("Amount")} />
            <Input value={editSnapDraft.currency} onChange={(e) => setEditSnapDraft((d) => ({ ...d, currency: e.target.value }))} placeholder={tr("Currency")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditSnap(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateSnap.isPending}>{updateSnap.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editTx} onOpenChange={(o) => { if (!o) { setEditTx(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit transaction")}</DialogTitle><DialogDescription>{tr("Update transaction details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveTx} className="section-stack">
            <div className="form-grid">
              <Input type="date" value={editTxDraft.date} onChange={(e) => setEditTxDraft((d) => ({ ...d, date: e.target.value }))} />
              <select value={editTxDraft.type} onChange={(e) => setEditTxDraft((d) => ({ ...d, type: e.target.value as "income" | "expense" | "transfer" }))} className="ui-input">
                <option value="expense">{tr("Expense")}</option><option value="income">{tr("Income")}</option><option value="transfer">{tr("Transfer")}</option>
              </select>
            </div>
            <div className="form-grid">
              <Input value={editTxDraft.amount} onChange={(e) => setEditTxDraft((d) => ({ ...d, amount: e.target.value }))} placeholder={tr("Amount")} />
              <Input value={editTxDraft.currency} onChange={(e) => setEditTxDraft((d) => ({ ...d, currency: e.target.value }))} placeholder={tr("Currency")} />
            </div>
            <Input value={editTxDraft.category} onChange={(e) => setEditTxDraft((d) => ({ ...d, category: e.target.value }))} placeholder={tr("Category (optional)")} />
            <Input value={editTxDraft.description} onChange={(e) => setEditTxDraft((d) => ({ ...d, description: e.target.value }))} placeholder={tr("Description (optional)")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditTx(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateTx.isPending}>{updateTx.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editHolding} onOpenChange={(o) => { if (!o) { setEditHolding(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit holding")}</DialogTitle><DialogDescription>{tr("Update holding details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveHolding} className="section-stack">
            <div className="form-grid">
              <Input value={editHoldingDraft.symbol} onChange={(e) => setEditHoldingDraft((d) => ({ ...d, symbol: e.target.value }))} placeholder={tr("Symbol")} />
              <Input value={editHoldingDraft.currency} onChange={(e) => setEditHoldingDraft((d) => ({ ...d, currency: e.target.value }))} placeholder={tr("Currency")} />
            </div>
            <Input value={editHoldingDraft.name} onChange={(e) => setEditHoldingDraft((d) => ({ ...d, name: e.target.value }))} placeholder={tr("Name (optional)")} />
            <div className="form-grid">
              <Input value={editHoldingDraft.quantity} onChange={(e) => setEditHoldingDraft((d) => ({ ...d, quantity: e.target.value }))} placeholder={tr("Quantity")} />
              <Input value={editHoldingDraft.costBasis} onChange={(e) => setEditHoldingDraft((d) => ({ ...d, costBasis: e.target.value }))} placeholder={tr("Cost basis (optional)")} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditHolding(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateHolding.isPending}>{updateHolding.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const wealthModule: ModuleDefinition = {
  id: "wealth",
  label: "Wealth",
  navLabel: "Wealth",
  path: "/wealth",
  accent: "brass",
  page: WealthPage,
  widgets: [{ id: "wealth-networth", title: "Net worth", component: WealthWidget }],
};