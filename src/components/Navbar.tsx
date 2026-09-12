'use client';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/store/useUserStore';

export default function Navbar() {
    const { user, session, loading, role } = useAuth();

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
        <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-[var(--color-secondary)] shadow-sm">
            <nav className="max-w-7xl mx-auto flex justify-between items-center px-6 py-3">
                {/* Logo a tema "Regioni Italiane" */}
                <Link
                    href="/"
                    className="flex items-center gap-2 text-xl font-semibold text-gray-900 tracking-tight hover:text-[var(--color-primary)] transition-colors"
                >
                    <span>
                        Quiz<span className="text-[var(--color-primary)]">App</span>
                    </span>

                    {/* Bandiera Italia (immagine SVG: le emoji-bandiera non vengono
                        renderizzate come bandiera su Windows, ma come testo "IT") */}
                    <img src="/images/it-flag.svg" alt="Italia" className="h-5 w-auto -mt-1" />
                </Link>

                {/* Navigation Links */}
                {/*<div className="hidden sm:flex items-center gap-6">*/}
                {/*    {user && role === 'user' && (*/}
                {/*        <Link*/}
                {/*            href="/quiz"*/}
                {/*            className="text-gray-700 hover:text-[var(--color-primary)] font-medium transition-colors"*/}
                {/*        >*/}
                {/*            Quiz*/}
                {/*        </Link>*/}
                {/*    )}*/}
                {/*    {user && role === 'admin' && (*/}
                {/*        <Link*/}
                {/*            href="/admin"*/}
                {/*            className="text-gray-700 hover:text-[var(--color-primary)] font-medium transition-colors"*/}
                {/*        >*/}
                {/*            Admin*/}
                {/*        </Link>*/}
                {/*    )}*/}
                {/*</div>*/}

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