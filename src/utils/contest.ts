export interface ContestConfig {
    title: string;
    description: string;
    maxVotes: number;
    pointsPerVote: number[];
    options: string[];
}

export function eligibleCandidates(config: ContestConfig | undefined, name: string | null): string[] | null {
    if (!config || !name || !config.options.includes(name)) return null;
    return config.options.filter((candidate) => candidate !== name);
}

export function validBallot(config: ContestConfig | undefined, name: string | null, votes: string[]): boolean {
    const candidates = eligibleCandidates(config, name);
    return !!config && !!candidates && config.pointsPerVote.length === config.maxVotes &&
        votes.length === config.maxVotes && new Set(votes).size === votes.length &&
        votes.every((vote) => candidates.includes(vote));
}
