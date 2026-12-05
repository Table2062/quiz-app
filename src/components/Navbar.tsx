'use client';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/store/useUserStore';

export default function Navbar() {
    const { session, loading } = useAuth();

    const handleLogout = async () => {
        try {
            // Scope 'local' pulisce la sessione salvata sul dispositivo senza dover
            // attendere la revoca lato server: su mobile con connessione instabile,
            // lo scope di default 'global' può far restare la promise in sospeso (o
            // fallire) impedendo il redirect e facendo sembrare il logout "bloccato".
            await supabase.auth.signOut({ scope: 'local' });
        } catch (err) {
            console.error('Errore durante il logout:', err);
        } finally {
            // Il redirect avviene comunque, anche in caso di errore/timeout della
            // chiamata di rete, così l'utente non resta mai bloccato in sessione.
            window.location.replace('/login');
        }
    };

    if (loading) return null;

    return (
        <header className="forest-header sticky top-0 z-50">
            <nav className="max-w-7xl mx-auto flex justify-between items-center gap-2 px-4 sm:px-6 py-3">
                <Link
                    href="/"
                    className="flex items-center gap-2 text-lg sm:text-xl font-bold text-gray-900 tracking-tight hover:text-[var(--color-primary)] transition-colors"
                >
                    <span aria-hidden="true">🍄</span>
                    <span>Quiz<span className="text-[var(--color-primary)]">App</span></span>
                </Link>

                {/* Auth Buttons */}
                <div className="flex items-center gap-3">
                    {session ? (
                        <button
                            onClick={handleLogout}
                            className="bg-[var(--color-error)] text-white px-4 py-2 rounded-lg font-medium text-sm shadow-sm hover:shadow-md transition-all hover:bg-red-600 hover:-translate-y-[1px]"
                        >
                            Logout
                        </button>
                    ) : (
                        <Link
                            href="/login"
                            className="bg-[var(--color-primary)] text-white px-4 py-2 rounded-lg font-medium text-sm shadow-sm hover:shadow-md transition-all hover:bg-[var(--color-primary-hover)] hover:-translate-y-[1px]"
                        >
                            Login
                        </Link>
                    )}
                </div>
            </nav>
        </header>
    );
}