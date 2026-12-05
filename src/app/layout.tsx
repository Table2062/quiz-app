import "./globals.css";
import type {Metadata} from "next";
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
    title: 'QuizApp - Party Fantabosco',
    description: 'Quiz e votazioni per una festa nel bosco incantato.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="it">
            <body>
                <Navbar />
                {children}
            </body>
        </html>
    );
}