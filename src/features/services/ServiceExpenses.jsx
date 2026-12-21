import { useState, useEffect } from 'react';
import styled from 'styled-components';
import { Plus, Edit2, Trash2, Calendar, RefreshCw } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import AssistantDoorway from '../../components/assistant/AssistantDoorway';
import Skeleton from '../../components/ui/Skeleton';
import SkeletonCards from '../../components/ui/SkeletonCards';
import SkeletonScreen from '../../components/ui/SkeletonScreen';
import SkeletonTable from '../../components/ui/SkeletonTable';
import { fetchExpenses, createExpense, updateExpense, deleteExpense, fetchServiceIncome, fetchCategories, createCategory, fetchCustomers } from '../../services/api';
import { sanitizeInput, sanitizeNumber } from '../../utils/sanitize';
import { formatCurrency } from '../../utils/currency';
import {
  RENEWAL_WINDOW_DAYS,
  localTodayIso,
  daysUntil,
  renewalHint,
  renewalTone,
  nextRenewalDate,
  summariseRenewals,
} from '../../utils/renewals';

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  flex-wrap: wrap;
  gap: 1rem;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
    margin-bottom: 1.25rem;
  }
`;

const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
    gap: 0.6rem;
  }
`;

const Title = styled.h1`
  font-size: 1.5rem;
  color: ${({ theme }) => theme.colors.primary};

  @media (max-width: 768px) { font-size: 1.35rem; }
`;

const SearchInput = styled.input`
  padding: 0.65rem 1rem 0.65rem 2.5rem;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: 8px;
  width: 280px;
  font-size: 0.9rem;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2389726C' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.35-4.35'/%3E%3C/svg%3E") 12px 50% no-repeat;
  @media (max-width: 768px) { width: 100%; }
`;

const AddButton = styled.button`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.25rem;
  background: ${({ theme }) => theme.colors.primary};
  color: white;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  &:hover { filter: brightness(1.15); }

  /* A primary action wants a full-width, thumb-sized target on a phone. */
  @media (max-width: 768px) {
    justify-content: center;
    min-height: 46px;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  background: white;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  @media (max-width: 768px) { display: none; }
`;

const Th = styled.th`
  text-align: left;
  padding: 1rem;
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: ${({ theme }) => theme.colors.text.muted};
  background: ${({ theme }) => theme.colors.background.surfaceVariant};
  border-bottom: 1px solid ${({ theme }) => theme.colors.outlineVariant};
`;

const Td = styled.td`
  padding: 1rem;
  border-bottom: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  font-size: 0.9rem;
`;

const SubCategoryTag = styled.span`
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  background: ${({ $type, theme }) =>
    $type === 'saas' ? '#E3F2FD' :
    $type === 'subcontractor' ? '#FFF3E0' :
    $type === 'hardware' ? '#F3E5F5' :
    $type === 'platform_fee' ? '#FFEBEE' : theme.colors.background.surfaceVariant};
  color: ${({ $type }) =>
    $type === 'saas' ? '#1565C0' :
    $type === 'subcontractor' ? '#E65100' :
    $type === 'hardware' ? '#7B1FA2' :
    $type === 'platform_fee' ? '#C62828' : '#555'};
`;

/* A renewal that has already passed is not "upcoming", but it is still money
   about to leave, so it keeps a colour of its own instead of disappearing. */
const renewalColor = ({ $tone }) =>
  $tone === 'overdue' ? '#C62828' : $tone === 'soon' ? '#875200' : undefined;

const RenewalBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.75rem;
  font-weight: ${({ $tone }) => ($tone ? 700 : 400)};
  color: ${({ $tone, theme }) => renewalColor({ $tone }) || theme.colors.text.muted};
`;

const AssetBadge = styled.span`
  font-size: 0.75rem;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  background: #F3E5F5;
  color: #7B1FA2;
  font-weight: 600;
`;

const ActionBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.35rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: ${({ $danger, theme }) => ($danger ? '#C62828' : theme.colors.text.muted)};
  border-radius: 6px;
  &:hover { background: ${({ theme }) => theme.colors.background.surfaceVariant}; color: ${({ $danger }) => ($danger ? '#C62828' : 'inherit')}; }

  /* Fingers need 44px; a mouse does not. */
  @media (max-width: 768px) {
    min-width: 44px;
    min-height: 44px;
  }
`;

const MobileGrid = styled.div`
  display: none;
  @media (max-width: 768px) { display: flex; flex-direction: column; gap: 0.75rem; }
`;

const MobileCard = styled.div`
  display: grid;
  gap: 0.45rem;
  background: white;
  border-radius: 12px;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  padding: 0.9rem 1rem;
  border-left: 4px solid ${({ $type }) =>
    $type === 'saas' ? '#1565C0' :
    $type === 'subcontractor' ? '#E65100' :
    $type === 'hardware' ? '#7B1FA2' :
    $type === 'platform_fee' ? '#C62828' : '#D4AF37'};
`;

const MobileHead = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
`;

const MobileTitle = styled.span`
  font-weight: 700;
  font-size: 0.95rem;
  line-height: 1.3;
  color: ${({ theme }) => theme.colors.text.main};
`;

const MobileAmount = styled.span`
  font-weight: 700;
  font-size: 0.95rem;
  white-space: nowrap;
  color: ${({ theme }) => theme.colors.text.main};
`;

const MobileTags = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
`;

const MobileMeta = styled.div`
  font-size: 0.8rem;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text.muted};
`;

const MobileRenewal = styled.div`
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.78rem;
  font-weight: 700;
  color: ${({ $tone }) => renewalColor({ $tone }) || '#875200'};
`;

const MobileActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.25rem;
  border-top: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  padding-top: 0.25rem;
  margin-top: 0.1rem;
`;

/* The text action sits on the left of the icon pair: it is the only one that
   writes a change, so it should not read as another icon in a row. */
const RenewButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-right: auto;
  padding: 0.4rem 0.6rem;
  border: 1px dashed ${({ theme }) => theme.colors.outlineVariant};
  border-radius: 8px;
  background: transparent;
  color: #875200;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

/* Platform fees arrive from a client payment, so there is nothing to edit here
   and an empty button row would just be dead space. */
const FeeNote = styled.div`
  font-size: 0.75rem;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.text.muted};
`;

const Pager = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin-top: 1.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text.muted};
`;

const PagerButton = styled.button`
  padding: 0.5rem 1rem;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: 8px;
  background: white;
  color: ${({ theme }) => theme.colors.primary};
  font-weight: 600;
  cursor: pointer;

  &:disabled { opacity: 0.5; cursor: not-allowed; }

  @media (max-width: 768px) { min-height: 44px; }
`;

const Label = styled.label`
  display: block;
  font-size: 0.85rem;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.primary};
  margin-bottom: 0.35rem;
`;

const Input = styled.input`
  width: 100%;
  padding: 0.7rem 0.85rem;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: 8px;
  font-size: 0.9rem;
  margin-bottom: 1rem;
`;

const Select = styled.select`
  width: 100%;
  padding: 0.7rem 0.85rem;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: 8px;
  font-size: 0.9rem;
  margin-bottom: 1rem;
  background: white;
`;

const Checkbox = styled.label`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  margin-bottom: 1rem;
  cursor: pointer;
`;

/* Two half-width fields are enterable with a mouse and cramped with a thumb. */
const FormRow = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
    gap: 0;
  }
`;

const StatRow = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;

  /* Four full-width cards push the list below the fold; two compact columns
     keep the summary visible and the records one scroll away. */
  @media (max-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem;
    margin-bottom: 1.25rem;
  }
`;

const StatCard = styled.div`
  background: white;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: 12px;
  padding: 1.25rem;

  h3 {
    font-size: 0.8rem;
    font-weight: 700;
    color: ${({ theme }) => theme.colors.text.muted};
    text-transform: uppercase;
    margin-bottom: 0.35rem;
  }

  .value {
    font-size: 1.5rem;
    font-weight: 600;
    color: ${({ theme }) => theme.colors.primary};
  }

  .sub {
    font-size: 0.8rem;
    color: ${({ theme }) => theme.colors.text.muted};
    margin-top: 0.25rem;
  }

  @media (max-width: 768px) {
    padding: 0.8rem 0.85rem;
    border-radius: 10px;

    h3 { font-size: 0.68rem; line-height: 1.2; }
    .value { font-size: 1.05rem; }
    .sub { font-size: 0.68rem; line-height: 1.25; }
  }
`;

const PAGE_SIZE = 20;

const SUBCATEGORIES = [
  { value: 'general', label: 'General', icon: '📋' },
  { value: 'saas', label: 'SaaS & Subscriptions', icon: '☁️' },
  { value: 'subcontractor', label: 'Subcontractor', icon: '👥' },
  { value: 'hardware', label: 'Hardware & Assets', icon: '💻' },
  { value: 'platform_fee', label: 'Platform Fees', icon: '💸' },
];

const formatShortDate = (iso) => {
  if (!iso) return '';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const ServiceExpenses = () => {
  const [expenses, setExpenses] = useState([]);
  const [serviceIncome, setServiceIncome] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [renewingId, setRenewingId] = useState(null);
  const [showCatInput, setShowCatInput] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [form, setForm] = useState({
    title: '', amount: '', category: 'SaaS & Subscriptions', date: new Date().toISOString().split('T')[0],
    subcategory: 'general', vendor: '', renewalDate: '', isAsset: false, assetLifetime: '', transactionFee: '', clientName: '', customerId: null,
  });

  const load = async () => {
    const [data, incomeData, cats, custs] = await Promise.all([fetchExpenses(), fetchServiceIncome(), fetchCategories('expense'), fetchCustomers()]);
    setExpenses(data);
    setServiceIncome(incomeData);
    setExpenseCategories(cats);
    setCustomers(custs);
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load().finally(() => setLoading(false)); }, []);

  const openAdd = () => {
    setEditId(null);
    setForm({ title: '', amount: '', category: '', date: new Date().toISOString().split('T')[0], subcategory: 'general', vendor: '', renewalDate: '', isAsset: false, assetLifetime: '', transactionFee: '', clientName: '' });
    setModalOpen(true);
  };

  const openEdit = (e) => {
    const stored = parseFloat(String(e.amount).replace(/[^\d.-]/g, '')) || 0;
    const fee = sanitizeNumber(e.transactionFee);
    setEditId(e.id);
    setForm({
      title: e.title, amount: (stored - fee) || '', category: e.category || '',
      date: e.date || '', subcategory: e.subcategory || 'general',
      vendor: e.vendor || '', renewalDate: e.renewalDate || '',
      isAsset: e.isAsset || false, assetLifetime: e.assetLifetime || '',
      transactionFee: fee || '', clientName: e.clientName || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const base = sanitizeNumber(form.amount);
    const fee = sanitizeNumber(form.transactionFee);
    const payload = {
      title: sanitizeInput(form.title, 100),
      amount: `${formatCurrency((base + fee))}`,
      category: form.category,
      date: form.date || null,
      subcategory: form.subcategory,
      vendor: sanitizeInput(form.vendor, 100),
      renewal_date: form.renewalDate || null,
      is_asset: form.isAsset,
      asset_lifetime_years: form.isAsset ? parseInt(form.assetLifetime) || null : null,
      transaction_fee: fee,
      client_name: form.clientName || '',
      customer_id: form.customerId || null,
    };
    try {
      if (editId) {
        await updateExpense(editId, payload);
      } else {
        await createExpense(payload);
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      console.error('Failed to save expense', error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteExpense(deleteTarget);
      setDeleteTarget(null);
      await load();
    } catch (error) {
      console.error('Failed to delete expense', error);
    } finally {
      setDeleting(false);
    }
  };

  /* A renewal is a dateless chore: nothing in the app will ever remind you, so
     the bill is advanced by hand the moment it is paid. Only the date moves. */
  const handleMarkRenewed = async (expense) => {
    const next = nextRenewalDate(expense, todayIso);
    setRenewingId(expense.id);
    try {
      await updateExpense(expense.id, { renewal_date: next });
      await load();
    } catch (error) {
      console.error('Failed to advance renewal', error);
    } finally {
      setRenewingId(null);
    }
  };

  const handleAddCategory = async () => {
    const name = sanitizeInput(newCatName.trim(), 50);
    if (!name) return;
    try {
      await createCategory({ name, type: 'expense' });
      const cats = await fetchCategories('expense');
      setExpenseCategories(cats);
      setForm(f => ({ ...f, category: name }));
      setNewCatName('');
      setShowCatInput(false);
    } catch (error) {
      console.error('Failed to add category', error);
    }
  };

  const filtered = expenses.filter(e =>
    (e.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (e.category || '').toLowerCase().includes(search.toLowerCase())
  );

  const platformFeeItems = serviceIncome
    .filter(i => (parseFloat(i.platformFee) || 0) > 0)
    .map(i => ({
      id: `fee-${i.id}`,
      title: `Platform fee — ${i.clientName || 'Client'}`,
      amount: `${formatCurrency(parseFloat(i.platformFee))}`,
      category: 'Platform Fees',
      subcategory: 'platform_fee',
      vendor: i.platformTag || '',
      date: i.paymentDate || '',
      renewalDate: null,
      isAsset: false,
      _isFee: true,
    }));

  const allItems = [...filtered, ...platformFeeItems.filter(f =>
    !search || f.title.toLowerCase().includes(search.toLowerCase()) || f.category.toLowerCase().includes(search.toLowerCase())
  )].sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    return db.localeCompare(da);
  });

  const totalPages = Math.ceil(allItems.length / PAGE_SIZE);
  const paginated = allItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totalAmt = expenses.reduce((s, e) => s + (parseFloat(String(e.amount).replace(/[^\d.-]/g, '')) || 0), 0);
  const saasTotal = expenses.filter(e => e.subcategory === 'saas').reduce((s, e) => s + (parseFloat(String(e.amount).replace(/[^\d.-]/g, '')) || 0), 0);
  const totalFees = serviceIncome.reduce((s, i) => s + (parseFloat(i.platformFee) || 0), 0);

  // One fixed "today" for the whole render: comparing each row against a fresh
  // Date() would let the table and the cards disagree mid-render.
  const [todayIso] = useState(localTodayIso);

  /* A renewal that has already passed is not "upcoming", but dropping it from
     the count is how a monthly subscription went silent: the date stayed in the
     past and the card read 0 forever. Overdue rows are now surfaced first. */
  const { overdue: overdueRenewals, dueSoon: dueRenewals, needsAttention: upcomingRenewals } =
    summariseRenewals(expenses, todayIso);

  if (loading) {
    return (
      <SkeletonScreen label="Loading expenses">
        <Skeleton height="2rem" width="35%" />
        <SkeletonCards count={4} />
        <SkeletonTable rows={6} cols={8} />
      </SkeletonScreen>
    );
  }

  return (
    <div>
      <Header>
        <Title>Expenses</Title>
        <HeaderActions>
          <SearchInput placeholder="Search expenses..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
          <AddButton onClick={openAdd}><Plus size={18} /> Add Expense</AddButton>
        </HeaderActions>
      </Header>

      <StatRow>
        <StatCard>
          <h3>Total Expenses</h3>
          <div className="value">{formatCurrency(totalAmt)}</div>
          <div className="sub">{expenses.length} entries</div>
        </StatCard>
        <StatCard>
          <h3>Platform Fees</h3>
          <div className="value" style={{ color: '#C62828' }}>{formatCurrency(totalFees)}</div>
          <div className="sub">{serviceIncome.filter(i => (parseFloat(i.platformFee) || 0) > 0).length} transactions with fees</div>
        </StatCard>
        <StatCard>
          <h3>SaaS & Subscriptions</h3>
          <div className="value">{formatCurrency(saasTotal)}</div>
          <div className="sub">{dueRenewals} renewals due in {RENEWAL_WINDOW_DAYS} days</div>
        </StatCard>
        <StatCard>
          <h3>Upcoming Renewals</h3>
          <div
            className="value"
            style={{ fontSize: '1.25rem', color: overdueRenewals ? '#C62828' : undefined }}
          >
            {upcomingRenewals}
          </div>
          <div className="sub">
            {overdueRenewals > 0
              ? `${overdueRenewals} overdue · ${dueRenewals} due in ${RENEWAL_WINDOW_DAYS} days`
              : `Next ${RENEWAL_WINDOW_DAYS} days`}
          </div>
        </StatCard>
      </StatRow>

      {allItems.length === 0 ? (
        <EmptyState $boxed>
          {search.trim() ? (
            <>
              <p style={{ fontWeight: 700, color: '#55423D' }}>No expenses match "{search.trim()}"</p>
              <p style={{ fontSize: '0.85rem' }}>Try a different word, or clear the search to see everything.</p>
            </>
          ) : (
            <>
              <p style={{ fontWeight: 700, color: '#55423D' }}>No expenses yet</p>
              <p style={{ fontSize: '0.85rem' }}>Record subscriptions, subcontractors and hardware here to see what the business costs to run.</p>
              <AssistantDoorway question="Where is my money going?">Ask the assistant about your expenses</AssistantDoorway>
            </>
          )}
        </EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Title</Th>
                <Th>Client</Th>
                <Th>Category</Th>
                <Th>Amount</Th>
                <Th>Vendor</Th>
                <Th>Date</Th>
                <Th>Renewal</Th>
                <Th style={{ width: 80 }}></Th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(e => {
                const amt = parseFloat(String(e.amount).replace(/[^\d.-]/g, '')) || 0;
                const renewalDays = daysUntil(e.renewalDate, todayIso);
                return (
                  <tr key={e.id}>
                    <Td style={{ fontWeight: 700, color: '#1C1C18' }}>{e.title}</Td>
                    <Td>{e.clientName || '—'}</Td>
                    <Td>{e.category ? <SubCategoryTag $type={e.subcategory}>{e.category}</SubCategoryTag> : '—'} {e.isAsset && <AssetBadge>Asset</AssetBadge>}</Td>
                    <Td className="data-tabular">{formatCurrency(amt)}</Td>
                    <Td>{e.vendor || '—'}</Td>
                    <Td>{e.date || '—'}</Td>
                    <Td>
                      {e.renewalDate ? (
                        <RenewalBadge $tone={renewalTone(renewalDays)}>
                          <Calendar size={14} />
                          {formatShortDate(e.renewalDate)} · {renewalHint(renewalDays)}
                        </RenewalBadge>
                      ) : '—'}
                    </Td>
                    <Td>
                      {!e._isFee && (
                        <div style={{ display: 'flex', gap: '0.25rem' }}>
                          {e.renewalDate && renewalDays !== null && renewalDays <= 0 && (
                            <ActionBtn
                              onClick={() => handleMarkRenewed(e)}
                              disabled={renewingId === e.id}
                              title={`Mark renewed — moves the next date to ${formatShortDate(nextRenewalDate(e, todayIso))}`}
                              aria-label={`Mark ${e.title} renewed`}
                              style={{ opacity: renewingId === e.id ? 0.5 : 1 }}
                            >
                              <RefreshCw size={16} />
                            </ActionBtn>
                          )}
                          <ActionBtn onClick={() => openEdit(e)} aria-label={`Edit ${e.title}`}><Edit2 size={16} /></ActionBtn>
                          <ActionBtn $danger onClick={() => setDeleteTarget(e.id)} aria-label={`Delete ${e.title}`}><Trash2 size={16} /></ActionBtn>
                        </div>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>

          <MobileGrid>
            {paginated.map(e => {
              const amt = parseFloat(String(e.amount).replace(/[^\d.-]/g, '')) || 0;
              const renewalDays = daysUntil(e.renewalDate, todayIso);
              // A card reads title -> amount -> what it was -> when. The fields
              // that used to be printed as six "Label value" rows (client,
              // vendor, date) join one scannable line instead.
              const meta = [
                e.clientName ? `For ${e.clientName}` : null,
                e.vendor || null,
                formatShortDate(e.date) || null,
              ].filter(Boolean).join(' · ');
              return (
                <MobileCard key={e.id} $type={e.subcategory}>
                  <MobileHead>
                    <MobileTitle>{e.title}</MobileTitle>
                    <MobileAmount className="data-tabular">{formatCurrency(amt)}</MobileAmount>
                  </MobileHead>
                  <MobileTags>
                    <SubCategoryTag $type={e.subcategory}>{e.category || 'General'}</SubCategoryTag>
                    {e.isAsset && <AssetBadge>Asset</AssetBadge>}
                  </MobileTags>
                  {meta && <MobileMeta>{meta}</MobileMeta>}
                  {e.renewalDate && (
                    <MobileRenewal $tone={renewalTone(renewalDays)}>
                      <Calendar size={14} />
                      Renews {formatShortDate(e.renewalDate)} · {renewalHint(renewalDays)}
                    </MobileRenewal>
                  )}
                  {e._isFee ? (
                    <FeeNote>Auto-recorded from a client payment</FeeNote>
                  ) : (
                    <MobileActions>
                      {renewalDays !== null && renewalDays <= 0 && (
                        <RenewButton
                          type="button"
                          onClick={() => handleMarkRenewed(e)}
                          disabled={renewingId === e.id}
                        >
                          <RefreshCw size={14} />
                          {renewingId === e.id ? 'Renewing…' : 'Mark renewed'}
                        </RenewButton>
                      )}
                      <ActionBtn onClick={() => openEdit(e)} aria-label={`Edit ${e.title}`}><Edit2 size={18} /></ActionBtn>
                      <ActionBtn $danger onClick={() => setDeleteTarget(e.id)} aria-label={`Delete ${e.title}`}><Trash2 size={18} /></ActionBtn>
                    </MobileActions>
                  )}
                </MobileCard>
              );
            })}
          </MobileGrid>

          {totalPages > 1 && (
            <Pager>
              <PagerButton type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</PagerButton>
              <span>Page {page} of {totalPages}</span>
              <PagerButton type="button" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</PagerButton>
            </Pager>
          )}
        </>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
        <h2 style={{ marginBottom: '1.5rem', color: '#6F240A' }}>{editId ? 'Edit Expense' : 'Add Expense'}</h2>
        <form onSubmit={handleSave}>
          <Label>Title *</Label>
          <Input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Adobe Creative Cloud" autoFocus />
          <Label>Client (for per-client P&L)</Label>
          <Select
            value={form.customerId ? String(form.customerId) : ''}
            onChange={e => {
              const selected = customers.find(c => String(c.id) === e.target.value);
              setForm(f => ({ ...f, clientName: selected?.name || '', customerId: selected?.id || null }));
            }}
          >
            <option value="">— General / Not attributed —</option>
            {customers.map(c => <option key={c.id} value={String(c.id)}>{c.name}{c.company ? ` (${c.company})` : ''}</option>)}
          </Select>
          <FormRow>
            <div>
              <Label>Amount (GHS)</Label>
              <Input type="number" step="0.01" required value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                <option value="">No category</option>
                {expenseCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </Select>
              {showCatInput ? (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Input style={{ marginBottom: 0, flex: 1 }} value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="New category name" autoFocus />
                  <button type="button" onClick={handleAddCategory} style={{ padding: '0.7rem 0.85rem', border: 'none', borderRadius: '8px', background: '#6F240A', color: 'white', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>Add</button>
                </div>
              ) : (
                <button type="button" onClick={() => setShowCatInput(true)} style={{ padding: '0.5rem 0.75rem', border: '1px dashed #ddd', borderRadius: '8px', background: 'transparent', color: '#6F240A', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', width: '100%' }}>+ New Category</button>
              )}
            </div>
          </FormRow>
          <FormRow>
            <div>
              <Label>Subcategory</Label>
              <Select value={form.subcategory} onChange={e => setForm(f => ({ ...f, subcategory: e.target.value }))}>
                {SUBCATEGORIES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </div>
            <div>
              <Label>Vendor</Label>
              <Input value={form.vendor} onChange={e => setForm(f => ({ ...f, vendor: e.target.value }))} placeholder="Vendor name" />
            </div>
          </FormRow>
          <FormRow>
            <div>
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div>
              <Label>Renewal Date</Label>
              <Input type="date" value={form.renewalDate} onChange={e => setForm(f => ({ ...f, renewalDate: e.target.value }))} />
            </div>
          </FormRow>
          <Checkbox>
            <input type="checkbox" checked={form.isAsset} onChange={e => setForm(f => ({ ...f, isAsset: e.target.checked }))} />
            This is a depreciating asset (laptop, tablet, server, etc.)
          </Checkbox>
          {form.isAsset && (
            <div>
              <Label>Asset Lifetime (years)</Label>
              <Input type="number" value={form.assetLifetime} onChange={e => setForm(f => ({ ...f, assetLifetime: e.target.value }))} placeholder="3" />
            </div>
          )}
          <Label>Transaction / Withdrawal Fee (GHS)</Label>
          <Input type="number" step="0.01" value={form.transactionFee} onChange={e => setForm(f => ({ ...f, transactionFee: e.target.value }))} placeholder="0.00" />
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button type="button" onClick={() => setModalOpen(false)} style={{ padding: '0.65rem 1.25rem', border: '1px solid #ddd', borderRadius: 8, background: 'white', cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ padding: '0.65rem 1.25rem', border: 'none', borderRadius: 8, background: saving ? '#997A6F' : '#6F240A', color: 'white', fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer' }}>{saving ? 'Saving...' : (editId ? 'Update' : 'Add')} Expense</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} title="Delete Expense" message="Are you sure?" confirmLoading={deleting} />
    </div>
  );
};

export default ServiceExpenses;
