import { render, waitFor } from '@testing-library/react';
import { session } from '@/lib/api';
import { sessionBody } from '@/lib/api/session.test-utils';
import { FinanceHome } from './finance-home';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

beforeEach(() => replace.mockReset());

describe('entrée du module Finance', () => {
  it('ouvre le premier onglet permis par les droits de la session', async () => {
    session.set(sessionBody(['finance_officer']));
    const { unmount } = render(<FinanceHome />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/finance/factures'));
    unmount();

    // L'admin du Recouvrement ne lit que les transactions du Recouvrement.
    session.set(sessionBody(['recovery_admin']));
    render(<FinanceHome />);
    await waitFor(() => expect(replace).toHaveBeenLastCalledWith('/finance/transactions'));
  });
});
