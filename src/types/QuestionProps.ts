export interface MatchingAnswer {
    left: string;
    right: string;
}

export interface MatchingResponse {
    left: string;
    right: string | null;
}

export type CorrectAnswers = string[] | MatchingAnswer[];
export type QuestionAnswer = string[] | MatchingResponse[];

export interface SpeedBonus {
    mode: string;
    maxBonus: number;
}

export interface Question {
    id: string | number;
    type: string;
    question: string;
    options: any[];
    correctAnswers?: CorrectAnswers; // solo lato admin
    timeLimit: number;
    audioPath?: string;
    answerDescription?: string;
    points?: number;
    speedBonus?: SpeedBonus;
}

export interface QuestionProps {
    question: Question;
    onAnswer: (answer: QuestionAnswer) => void;
    disabled?: boolean;
}