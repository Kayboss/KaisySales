import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import SkeletonScreen from '../../components/ui/SkeletonScreen';
import SkeletonTable from '../../components/ui/SkeletonTable';
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer } from '../../services/api';
import AssistantDoorway from '../../components/assistant/AssistantDoorway';
import { sanitizeInput } from '../../utils/sanitize';

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  flex-wrap: wrap;
  gap: 1rem;
`;

const Title = styled.h1`
  font-size: 1.5rem;
  color: ${({ theme }) => theme.colors.primary};
`;

const SearchInput = styled.input`
  padding: 0.65rem 1rem 0.65rem 2.5rem;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  width: 280px;
  font-size: 0.9rem;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2389726C' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.35-4.35'/%3E%3C/svg%3E") 12px 50% no-repeat;

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const HeaderActions = styled.div`
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;

  @media (max-width: 768px) {
    width: 100%;
    flex-direction: column;
  }
`;

const AddButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.65rem 1.25rem;
  background: ${({ theme }) => theme.colors.primary};
  color: white;
  border: none;
  border-radius: ${({ theme }) => theme.borderRadius.md};
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: ${({ theme }) => theme.transitions.fast};

  &:hover { filter: brightness(1.15); }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  background: white;
  border-radius: ${({ theme }) => theme.borderRadius.lg};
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

const ActionBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.35rem;
  color: ${({ theme }) => theme.colors.text.muted};
  border-radius: 6px;

  &:hover {
    background: ${({ theme }) => theme.colors.background.surfaceVariant};
    color: ${({ theme }) => theme.colors.primary};
  }
`;

const MobileGrid = styled.div`
  display: none;
  @media (max-width: 768px) {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
`;

const MobileCard = styled.div`
  background: white;
  border-radius: ${({ theme }) => theme.borderRadius.lg};
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  padding: 0.85rem 1rem;
  display: flex;
  align-items: center;
  gap: 0.85rem;
`;

const MobileAvatar = styled.div`
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.text.onPrimary};
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.95rem;
  font-weight: 700;
`;

const CustomerLink = styled(Link)`
  flex: 1;
  /* without min-width:0 a long name refuses to shrink and pushes the
     action buttons off the edge of a narrow screen */
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  text-decoration: none;
  color: inherit;
  /* the whole block is the tap target, so it needs a pressed state */
  &:active {
    opacity: 0.6;
  }
`;

const MobileName = styled.div`
  font-weight: 600;
  font-size: 1rem;
  color: ${({ theme }) => theme.colors.text.main};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const MobilePhone = styled.div`
  font-size: 0.875rem;
  color: ${({ theme }) => theme.colors.text.muted};
  margin-top: 0.15rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const MobileActions = styled.div`
  display: flex;
  gap: 0.15rem;
  flex-shrink: 0;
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
  border-radius: ${({ theme }) => theme.borderRadius.md};
  font-size: 0.9rem;
  margin-bottom: 1rem;
`;

const Textarea = styled.textarea`
  width: 100%;
  padding: 0.7rem 0.85rem;
  border: 1px solid ${({ theme }) => theme.colors.outlineVariant};
  border-radius: ${({ theme }) => theme.borderRadius.md};
  font-size: 0.9rem;
  margin-bottom: 1rem;
  resize: vertical;
  font-family: inherit;
`;

const PAGE_SIZE = 20;

const initials = (name) => {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const letters = words.length > 1
    ? words[0][0] + words[words.length - 1][0]
    : words[0].slice(0, 2);
  return letters.toUpperCase();
};

const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', location: '', notes: '' });

  const load = async () => {
    const data = await fetchCustomers();
    setCustomers(data);
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load().finally(() => setLoading(false)); }, []);

  const openAdd = () => {
    setEditId(null);
    setForm({ name: '', email: '', phone: '', location: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditId(c.id);
    setForm({ name: c.name, email: c.email || '', phone: c.phone || '', location: c.location || '', notes: c.notes || '' });
    setModalOpen(true);
  };

  const normalName = (v) => (v || '').trim().toLowerCase();
  const normalPhone = (v) => (v || '').replace(/[^\d+]/g, '');

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      name: sanitizeInput(form.name, 100),
      email: sanitizeInput(form.email, 100),
      phone: sanitizeInput(form.phone, 30),
      location: sanitizeInput(form.location, 200),
      notes: sanitizeInput(form.notes, 500),
    };

    const nameKey = normalName(payload.name);
    const phoneKey = normalPhone(payload.phone);
    const nameClash = customers.find(c => String(c.id) !== String(editId) && normalName(c.name) === nameKey);
    if (nameClash) {
      alert(`A customer named "${nameClash.name}" already exists. Use a different name, or open that customer instead.`);
      return;
    }
    const phoneClash = phoneKey
      ? customers.find(c => String(c.id) !== String(editId) && normalPhone(c.phone) && normalPhone(c.phone) === phoneKey)
      : null;
    if (phoneClash) {
      alert(`This phone number is already saved for "${phoneClash.name}". Use a different number, or open that customer instead.`);
      return;
    }

    setSaving(true);
    try {
      if (editId) {
        await updateCustomer(editId, payload);
      } else {
        await createCustomer(payload);
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      console.error('Failed to save customer', error);
      alert('Failed to save customer. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCustomer(deleteTarget);
      setDeleteTarget(null);
      await load();
    } catch (error) {
      console.error('Failed to delete customer', error);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = customers.filter(c =>
    (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (c.email || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (loading) {
    return (
      <SkeletonScreen label="Loading customers">
        <Skeleton height="2rem" width="35%" />
        <SkeletonTable rows={6} cols={5} />
      </SkeletonScreen>
    );
  }

  return (
    <div>
      <Header>
        <Title>Customers</Title>
        <HeaderActions>
          <SearchInput placeholder="Search customers..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
          <AddButton onClick={openAdd}><Plus size={18} /> Add Customer</AddButton>
        </HeaderActions>
      </Header>

      <Table>
        <thead>
          <tr>
            <Th>Name</Th>
            <Th>Email</Th>
            <Th>Phone</Th>
            <Th>Location</Th>
            <Th style={{ width: 80 }}></Th>
          </tr>
        </thead>
        <tbody>
          {paginated.map(c => (
            <tr key={c.id}>
              <Td><Link to={`/customers/${c.id}`} style={{ color: '#6F240A', fontWeight: 700, textDecoration: 'none' }} onMouseOver={e => e.currentTarget.style.textDecoration = 'underline'} onMouseOut={e => e.currentTarget.style.textDecoration = 'none'}>{c.name}</Link></Td>
              <Td>{c.email || '-'}</Td>
              <Td>{c.phone || '-'}</Td>
              <Td>{c.location || '-'}</Td>
              <Td>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <ActionBtn onClick={() => openEdit(c)}><Edit2 size={16} /></ActionBtn>
                  <ActionBtn onClick={() => setDeleteTarget(c.id)}><Trash2 size={16} /></ActionBtn>
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      <MobileGrid>
        {paginated.map(c => (
          <MobileCard key={c.id}>
            <CustomerLink to={`/customers/${c.id}`}>
              <MobileAvatar aria-hidden="true">{initials(c.name)}</MobileAvatar>
              <div style={{ minWidth: 0 }}>
                <MobileName>{c.name}</MobileName>
                <MobilePhone>{c.phone || 'No phone number'}</MobilePhone>
              </div>
            </CustomerLink>
            <MobileActions>
              <ActionBtn onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`}><Edit2 size={16} /></ActionBtn>
              <ActionBtn onClick={() => setDeleteTarget(c.id)} aria-label={`Delete ${c.name}`}><Trash2 size={16} /></ActionBtn>
            </MobileActions>
          </MobileCard>
        ))}
        {paginated.length === 0 && (
          <>
            <EmptyState>No customers found.</EmptyState>
            <AssistantDoorway question="How do I add a customer?" />
          </>
        )}
      </MobileGrid>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} style={{ padding: '0.5rem 1rem', border: '1px solid #ddd', borderRadius: 6, background: 'white', cursor: page <= 1 ? 'not-allowed' : 'pointer', opacity: page <= 1 ? 0.5 : 1 }}>Prev</button>
          <span style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>{page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} style={{ padding: '0.5rem 1rem', border: '1px solid #ddd', borderRadius: 6, background: 'white', cursor: page >= totalPages ? 'not-allowed' : 'pointer', opacity: page >= totalPages ? 0.5 : 1 }}>Next</button>
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
        <h2 style={{ marginBottom: '1.5rem', color: '#6F240A' }}>{editId ? 'Edit Customer' : 'Add Customer'}</h2>
        <form onSubmit={handleSave}>
          <Label>Full Name *</Label>
          <Input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Customer name" autoFocus />
          <Label>Email</Label>
          <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" />
          <Label>Phone</Label>
          <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+233 XX XXX XXXX" />
          <Label>Location</Label>
          <Input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="City, Region" />
          <Label>Notes</Label>
          <Textarea rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes..." />
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button type="button" onClick={() => setModalOpen(false)} style={{ padding: '0.65rem 1.25rem', border: '1px solid #ddd', borderRadius: 8, background: 'white', cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ padding: '0.65rem 1.25rem', border: 'none', borderRadius: 8, background: saving ? '#997A6F' : '#6F240A', color: 'white', fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer' }}>
              {saving ? 'Saving...' : (editId ? 'Update' : 'Add')} Customer
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        title="Delete Customer"
        message="Are you sure you want to delete this customer?"
        confirmLoading={deleting}
      />
    </div>
  );
};

export default Customers;
