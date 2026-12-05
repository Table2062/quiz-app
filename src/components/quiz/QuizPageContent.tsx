'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Question } from '@/types/QuestionProps';
import { renderQuestion } from '@/utils/renderQuestion';
import { useAuth } from '@/store/useUserStore';
import { getServerClockOffsetMs, nowSynced } from '@/utils/serverClock';
import contestConfig from '@/data/contest_options.json';
import { eligibleCandidates, validBallot, type ContestConfig } from '@/utils/contest';

interface ContestState {
    id: string;
    category: string;
    is_active: boolean;
    started_at?: string;
    ended_at?: string;
}

export default function QuizPageContent() {
    const { user } = useAuth();

    const [quizState, setQuizState] = useState<any | null>(null);
    const [contestState, setContestState] = useState<ContestState | null>(null);

    const [questions, setQuestions] = useState<Question[]>([]);
    const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);

    const [timeLeft, setTimeLeft] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
    const [showScrollHint, setShowScrollHint] = useState<boolean>(false);

    useEffect(() => {
        getServerClockOffsetMs().then(setClockOffsetMs);
    }, []);

    // Punteggio finale quiz
    const [finalPoints, setFinalPoints] = useState<number | null>(null);
    const [lastQuizName, setLastQuizName] = useState<string | null>(null);
    const [finalLoading, setFinalLoading] = useState(false);

    // Contest
    const [identity, setIdentity] = useState<{ userId: string; name: string | null; error: boolean } | null>(null);
    const [selectedVotes, setSelectedVotes] = useState<string[]>([]);
    const [submitted, setSubmitted] = useState<boolean>(false);
    const [alreadyVoted, setAlreadyVoted] = useState<boolean>(false);
    const [voteCheck, setVoteCheck] = useState<{ key: string; error: boolean } | null>(null);
    const [voteError, setVoteError] = useState('');
    const [sending, setSending] = useState(false);
    const sendingRef = useRef(false);
    const config = contestState ? (contestConfig as Record<string, ContestConfig>)[contestState.category] : undefined;
    const identityReady = !!user && identity?.userId === user.id;
    const name = identityReady ? identity?.name ?? null : null;
    const candidates = eligibleCandidates(config, name);
    const ballotKey = contestState && user ? `${contestState.id}:${contestState.category}:${user.id}` : '';
    const ballotKeyRef = useRef(ballotKey);
    ballotKeyRef.current = ballotKey;
    const voteCheckReady = voteCheck?.key === ballotKey && !voteCheck.error;
    const ballotReady = identityReady && !identity?.error && !!candidates && voteCheckReady;
    const canSubmit = ballotReady && !submitted && !sending && validBallot(config, name, selectedVotes);

    useEffect(() => {
        let cancelled = false;
        const fetchName = async () => {
            if (user?.id) {
                const userId = user.id;
                try {
                    const { data, error } = await supabase
                        .from('users')
                        .select('name')
                        .eq('id', userId)
                        .maybeSingle();
                    if (!cancelled) setIdentity({ userId, name: data?.name ?? null, error: !!error });
                } catch {
                    if (!cancelled) setIdentity({ userId, name: null, error: true });
                }
            }
        };
        fetchName();
        return () => { cancelled = true; };
    }, [user?.id]);

    // ==============================================================
    // 🔹 Load quiz + contest state (realtime + polling)
    // ==============================================================
    const contestCategory = contestState?.category;
    const userId = user?.id;
    useEffect(() => {
        let channel: ReturnType<typeof supabase.channel> | null = null;

        const fetchStates = async () => {
            const [{ data: quiz }, { data: contest }] = await Promise.all([
                supabase.from('quiz_state').select('*').eq('is_active', true).maybeSingle(),
                supabase.from('contest_state').select('*').eq('is_active', true).maybeSingle(),
            ]);

            setQuizState(quiz ?? null);
            setContestState(contest ?? null);
            setLoading(false);
        };

        const setupChannel = () => {
            channel = supabase
                .channel('quiz_and_contest_updates')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'quiz_state' },
                    (payload) => {
                        const q = payload.new as any;
                        setQuizState(q?.is_active ? q : null);
                    },
                )
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'contest_state' },
                    (payload) => {
                        const c = payload.new as ContestState;
                        setContestState(c?.is_active ? c : null);
                    },
                )
                // Canale "broadcast" a bassissima latenza (in aggiunta a postgres_changes, che rimane
                // come fallback affidabile basato su DB): evita il ritardo dovuto alla replica WAL di
                // Postgres quando l'admin avvia/avanza un quiz o un contest con molti dispositivi collegati.
                .on('broadcast', { event: 'quiz_state' }, (payload) => {
                    const q = payload.payload as any;
                    setQuizState(q?.is_active ? q : null);
                })
                .on('broadcast', { event: 'contest_state' }, (payload) => {
                    const c = payload.payload as ContestState;
                    setContestState(c?.is_active ? c : null);
                })
                .subscribe();
        };

        fetchStates();
        setupChannel();

        const interval = setInterval(fetchStates, 15000);

        // 🔹 Su mobile il browser può chiudere il socket realtime quando l'app va in
        // background (es. l'utente apre un'altra app per leggere una notifica). Al
        // ritorno in primo piano risincronizziamo subito lo stato e ricreiamo il canale,
        // così l'interfaccia non resta "impuntata" in attesa di un evento che potrebbe
        // non arrivare mai su un socket morto.
        const resync = () => {
            if (document.visibilityState !== 'visible') return;
            fetchStates();
            if (channel) supabase.removeChannel(channel);
            setupChannel();
        };

        document.addEventListener('visibilitychange', resync);
        window.addEventListener('focus', resync);
        window.addEventListener('pageshow', resync);

        return () => {
            if (channel) supabase.removeChannel(channel);
            clearInterval(interval);
            document.removeEventListener('visibilitychange', resync);
            window.removeEventListener('focus', resync);
            window.removeEventListener('pageshow', resync);
        };
    }, []);

    // ==============================================================
    // 🔹 Reset punti quando parte un nuovo quiz
    // ==============================================================
    useEffect(() => {
        if (quizState?.quiz_name) {
            setFinalPoints(null);
            setFinalLoading(false);
            setLastQuizName(quizState.quiz_name);
        }
    }, [quizState?.quiz_name]);

    // ==============================================================
    // 🔹 Carica quiz JSON
    // ==============================================================
    useEffect(() => {
        const loadQuiz = async () => {
            if (!quizState?.quiz_name) return;
            try {
                const res = await fetch(`/data/${quizState.quiz_name}.json?ts=${Date.now()}`);
                if (!res.ok) throw new Error('Quiz non trovato');
                const json = await res.json();
                setQuestions(json.questions);
            } catch (err) {
                console.error('Errore caricamento quiz:', err);
                setQuestions([]);
            }
        };
        loadQuiz();
    }, [quizState?.quiz_name]);

    // ==============================================================
    // 🔹 Imposta domanda corrente e timer
    // ==============================================================
    useEffect(() => {
        if (!quizState || !questions.length) return;

        const q = questions[quizState.current_question];
        setCurrentQuestion(q);

        const start = new Date(quizState.question_start).getTime();
        const duration = quizState.question_duration * 1000;

        const tick = () => {
            const now = nowSynced(clockOffsetMs);
            const diff = Math.max(0, Math.floor((start + duration - now) / 1000));
            setTimeLeft(diff);
        };

        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [
        quizState?.current_question,
        quizState?.question_start,
        quizState?.question_duration,
        questions,
        clockOffsetMs,
    ]);

    // ==============================================================
    // 🔹 Recupero punti finali quiz
    // ==============================================================
    useEffect(() => {
        const fetchFinalPoints = async () => {
            if (quizState || contestState || !user || finalPoints !== null) return;

            setFinalLoading(true);

            let quizId = lastQuizName;

            if (!quizId) {
                const { data: lastSession } = await supabase
                    .from('quiz_state')
                    .select('quiz_name, ended_at')
                    .not('ended_at', 'is', null)
                    .order('ended_at', { ascending: false })
                    .limit(1)
                    .maybeSingle();

                quizId = lastSession?.quiz_name ?? null;
                setLastQuizName(quizId);
            }

            if (!quizId) {
                setFinalLoading(false);
                return;
            }

            const { data } = await supabase.rpc('get_user_total_points', {
                p_user_id: user.id,
                p_quiz_id: quizId,
            });

            const val =
                typeof data === 'number'
                    ? data
                    : Array.isArray(data)
                        ? Object.values(data[0] ?? {})[0]
                        : Object.values(data ?? {})[0];

            setFinalPoints(typeof val === 'number' ? val : 0);
            setFinalLoading(false);
        };

        fetchFinalPoints();
    }, [quizState, contestState, user, lastQuizName, finalPoints]);

    // ==============================================================
    // 🔹 Salva risposta quiz
    // ==============================================================
    const handleAnswer = async (answer: any) => {
        if (!quizState || !currentQuestion || !user) return;

        await supabase.from('answers').insert({
            user_id: user.id,
            quiz_id: quizState.quiz_name,
            question_id: currentQuestion.id,
            selected_options: answer,
            session_id: quizState.id,
        });
    };

    // ==============================================================
    // 🔹 Check: utente ha già votato (ORDINATO 🥇🥈🥉)
    // ==============================================================
    useEffect(() => {
        let cancelled = false;
        setVoteCheck(null);
        setSelectedVotes([]);
        setSubmitted(false);
        setAlreadyVoted(false);
        setVoteError('');
        const checkIfAlreadyVoted = async () => {
            if (!contestCategory || !userId || !ballotKey) return;

            try {
                const { data, error } = await supabase
                    .from('contest_votes')
                    .select('candidate, points')
                    .eq('user_id', userId)
                    .eq('category', contestCategory)
                    .order('points', { ascending: false });

                if (cancelled) return;
                if (data && data.length > 0) {
                    setAlreadyVoted(true);
                    setSubmitted(true);
                    setSelectedVotes(data.map((v) => v.candidate));
                }
                setVoteCheck({ key: ballotKey, error: !!error });
            } catch {
                if (!cancelled) setVoteCheck({ key: ballotKey, error: true });
            }
        };

        checkIfAlreadyVoted();
        return () => { cancelled = true; };
    }, [ballotKey, contestCategory, userId]);

    // ==============================================================
    // 🔹 Indicatore "scorri per altre opzioni" nel contest
    // ==============================================================
    useEffect(() => {
        if (!contestState) {
            setShowScrollHint(false);
            return;
        }

        const checkScroll = () => {
            const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
            const distanceFromBottom = scrollableHeight - window.scrollY;
            // Nasconde il suggerimento quando l'utente è arrivato (quasi) in fondo alla lista
            setShowScrollHint(distanceFromBottom > 40);
        };

        checkScroll();
        window.addEventListener('scroll', checkScroll, { passive: true });
        window.addEventListener('resize', checkScroll);

        return () => {
            window.removeEventListener('scroll', checkScroll);
            window.removeEventListener('resize', checkScroll);
        };
    }, [contestState, candidates?.length]);

    // ==============================================================
    // 🔹 Submit voto contest
    // ==============================================================
    const handleContestVote = async () => {
        if (!contestState || !user || !config || !canSubmit || sendingRef.current ||
            !validBallot(config, name, selectedVotes)) return;
        sendingRef.current = true;
        setSending(true);
        setVoteError('');

        const rows = selectedVotes.map((candidate, idx) => ({
            user_id: user.id,
            category: contestState.category,
            candidate,
            points: config.pointsPerVote[idx],
        }));

        try {
            const { error } = await supabase.from('contest_votes').insert(rows);
            if (error) throw error;
            if (ballotKeyRef.current === ballotKey) setSubmitted(true);
        } catch {
            if (ballotKeyRef.current === ballotKey) setVoteError('Non è stato possibile inviare il voto. Riprova.');
        } finally {
            sendingRef.current = false;
            setSending(false);
        }
    };

    // ==============================================================
    // 🔹 Helpers UI
    // ==============================================================
    const getPositionLabel = (candidate: string) => {
        const idx = selectedVotes.indexOf(candidate);
        if (idx === -1) return null;

        const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : ''));
        const points = config?.pointsPerVote[idx] ?? 0;

        return `${medal} ${idx + 1}º (${points} pt)`.trim();
    };

    // ==============================================================
    // 🔹 UI STATES
    // ==============================================================
    if (loading) {
        return <main className="flex items-center justify-center h-screen text-white">Caricamento…</main>;
    }

    // =======================
    // Contest attivo
    // =======================
    if (contestState) {
        const toggleSelect = (candidate: string) => {
            if (!ballotReady || submitted || !candidates?.includes(candidate) || !config) return;
            setSelectedVotes((prev) =>
                prev.includes(candidate)
                    ? prev.filter((c) => c !== candidate)
                    : prev.length < config.maxVotes
                        ? [...prev, candidate]
                        : prev,
            );
        };

        return (
            <main className="forest-card max-w-xl mx-4 sm:mx-auto mt-6 sm:mt-10 p-6 pb-28 bg-white shadow-md rounded-lg">
                <h1 className="text-2xl font-bold text-center mb-4">
                    🍄 {config?.title ?? 'Votazione non disponibile'} 🍄
                </h1>
                {config && <p className="text-center text-gray-600 mb-4">{config.description}</p>}
                {!config ? (
                    <p role="status" className="text-center mb-4">Questa votazione non è disponibile per questa festa.</p>
                ) : !identityReady ? (
                    <p role="status" className="text-center mb-4">Verifica del profilo in corso…</p>
                ) : identity?.error ? (
                    <p role="alert" className="text-center mb-4">Non è stato possibile verificare il profilo. Ricarica la pagina per riprovare.</p>
                ) : !candidates ? (
                    <p role="status" className="text-center mb-4">Il nome del tuo profilo non è tra i partecipanti a questa votazione.</p>
                ) : voteCheck?.key !== ballotKey ? (
                    <p role="status" className="text-center mb-4">Verifica dei voti in corso…</p>
                ) : voteCheck.error ? (
                    <p role="alert" className="text-center mb-4">Non è stato possibile verificare i tuoi voti. Ricarica la pagina per riprovare.</p>
                ) : null}

                {alreadyVoted && (
                    <div className="mb-4 p-3 rounded-md bg-green-100 text-green-800 text-center font-semibold">
                        ✅ Hai già votato
                    </div>
                )}

                {ballotReady && !submitted && !alreadyVoted && config && (
                    <p className="text-center text-sm text-gray-600 mb-3">
                        Selezionati: {selectedVotes.length}/{config.maxVotes}. L’ordine determina i punti; tocca un nome per rimuoverlo.
                    </p>
                )}

                {ballotReady && contestState.category === 'FANTABOSCO_DOLCE' && (
                    <p className="font-semibold mb-3">Il dolce di:</p>
                )}
                {ballotReady && contestState.category === 'FANTABOSCO_BEVANDA' && (
                    <p className="font-semibold mb-3">La bevanda di:</p>
                )}
                <ul className="space-y-3">
                    {ballotReady && candidates
                        .map((candidate) => {
                            const isSelected = selectedVotes.includes(candidate);
                            const posLabel = getPositionLabel(candidate);

                            return (
                                <li key={candidate}>
                                    <button
                                        onClick={() => toggleSelect(candidate)}
                                        disabled={submitted || sending}
                                        aria-pressed={isSelected}
                                        className={`w-full px-4 py-3 rounded-lg border flex justify-between items-center ${
                                            isSelected
                                                ? 'bg-green-500 text-white border-green-500'
                                                : 'bg-gray-50 hover:bg-gray-100 border-gray-300'
                                        }`}
                                    >
                                        <span>{candidate}</span>
                                        {posLabel && (
                                            <span className="text-xs font-semibold bg-white/20 px-2 py-1 rounded-md">
                                                {posLabel}
                                            </span>
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                </ul>

                {/* Suggerimento "scorri per altre opzioni": visibile finché l'utente non
                    raggiunge il fondo della lista, per far capire che ci sono altri candidati. */}
                {showScrollHint && ballotReady && !submitted && (
                    <div className="fixed bottom-20 left-0 right-0 z-30 flex justify-center pointer-events-none">
                        <span className="bg-black/70 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-md animate-bounce">
                            ▼ Scorri per altre opzioni
                        </span>
                    </div>
                )}

                {/* Barra fissa in fondo allo schermo: il pulsante "Invia voto" resta sempre
                    visibile su mobile, anche con molte opzioni e la tastiera/scroll lunghi. */}
                <div
                    className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.08)]"
                    style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
                >
                    <div className="max-w-xl mx-auto px-6 py-3 text-center">
                        {voteError && <p role="alert" className="text-red-700 mb-2">{voteError}</p>}
                        <button
                            onClick={handleContestVote}
                            disabled={!canSubmit}
                            className="w-full sm:w-auto bg-[var(--color-primary)] text-white px-6 py-3 rounded-md font-semibold disabled:bg-gray-400"
                        >
                            {sending ? 'Invio in corso…' : submitted
                                ? 'Voto registrato'
                                : config ? `Invia voto (${selectedVotes.length}/${config.maxVotes})` : 'Invia voto'}
                        </button>
                    </div>
                </div>
            </main>
        );
    }

    // =======================
    // Quiz attivo
    // =======================
    if (quizState && currentQuestion) {
        return (
            <main className="forest-card max-w-xl mx-4 sm:mx-auto mt-6 sm:mt-10 p-6 bg-white shadow-md rounded-lg">
                <div className="flex justify-between mb-4">
                    <span>
                        Domanda {quizState.current_question + 1} / {questions.length}
                    </span>
                    <span className={timeLeft <= 5 ? 'text-red-600' : ''}>⏱️ {timeLeft}s</span>
                </div>

                {renderQuestion(currentQuestion, {
                    onAnswer: handleAnswer,
                    disabled: timeLeft <= 0,
                })}
            </main>
        );
    }

    // =======================
    // Benvenuto
    // =======================
    return (
        <main className="forest-welcome flex flex-col items-center justify-center text-center px-4 sm:px-6">
            <span className="forest-decor" aria-hidden="true">
                <span>
                    <svg viewBox="0 0 40 40">
                        <path d="M17 18C7 3 2 12 14 23M23 18C33 3 38 12 26 23" fill="#efb6d6" stroke="#fff1d2" strokeWidth="1.5" />
                        <circle cx="20" cy="12" r="3" fill="#ffe1ad" />
                        <path d="M20 15L14 29H26Z" fill="#f3c866" />
                        <path d="M17 29L15 34M23 29L25 34" stroke="#ffe1ad" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                </span>
                <span>
                    <svg viewBox="0 0 40 40">
                        <path d="M20 11C15 5 5 9 6 20C7 29 13 35 20 32C27 35 33 29 34 20C35 9 25 5 20 11Z" fill="#e87b80" />
                        <path d="M20 11C20 7 22 4 25 3" fill="none" stroke="#765638" strokeWidth="2" strokeLinecap="round" />
                        <path d="M21 7C22 3 27 3 29 4C28 8 24 9 21 7Z" fill="#a3d08b" />
                    </svg>
                </span>
                <span>
                    <svg viewBox="0 0 40 40">
                        <path d="M20 11C15 5 5 9 6 20C7 29 13 35 20 32C27 35 33 29 34 20C35 9 25 5 20 11Z" fill="#b5d77f" />
                        <path d="M20 11C20 7 22 4 25 3" fill="none" stroke="#765638" strokeWidth="2" strokeLinecap="round" />
                        <path d="M21 7C22 3 27 3 29 4C28 8 24 9 21 7Z" fill="#80b984" />
                    </svg>
                </span>
                <span>
                    <svg viewBox="0 0 40 40">
                        <path d="M20 3C21 13 27 19 37 20C27 21 21 27 20 37C19 27 13 21 3 20C13 19 19 13 20 3Z" fill="#ffe4a0" />
                    </svg>
                </span>
            </span>
            <div className="max-w-md w-full">
                <p className="forest-eyebrow">✨ Una festa incantata ✨</p>
                <h1 className="text-2xl sm:text-4xl font-bold mb-4 text-white break-words flex items-center justify-center gap-3">
                    🌳 Party Fantabosco 🍄
                </h1>
                <p className="text-lg sm:text-2xl font-semibold text-[var(--color-secondary)] mb-2">
                    Amici di Città Laggiù, siete pronti a giocare?
                </p>
                <p className="text-base sm:text-lg text-gray-300">
                    Nessun quiz o contest attivo al momento.
                </p>
            </div>
        </main>
    );
}
