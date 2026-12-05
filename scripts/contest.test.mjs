import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { eligibleCandidates, validBallot } from '../src/utils/contest.ts';

const admin = JSON.parse(await readFile(new URL('../src/data/contest_options.json', import.meta.url)));
const player = JSON.parse(await readFile(new URL('../public/data/contest_options.json', import.meta.url)));
const names = ['Pepah', 'Chiara', 'Davide F', 'Eugenia', 'Maurizio', 'Cristian', 'Flavio', 'Ginger', 'Mary'];

test('edition configurations agree and isolate previous categories', () => {
    assert.deepEqual(player, admin);
    assert.deepEqual(Object.keys(admin), ['FANTABOSCO_COSPLAY', 'FANTABOSCO_BEVANDA', 'FANTABOSCO_DOLCE']);
    for (const [key, config] of Object.entries(admin)) {
        assert.deepEqual(config.options, names);
        assert.deepEqual(config.pointsPerVote, key.endsWith('COSPLAY') ? [12, 10, 8, 7, 6] : [12, 10, 8]);
        assert.equal(config.maxVotes, config.pointsPerVote.length);
    }
});

test('only named participants can vote for other candidates in exact rank count', () => {
    for (const config of Object.values(admin)) {
        assert.equal(eligibleCandidates(config, null), null);
        assert.equal(eligibleCandidates(config, 'Ospite'), null);
        assert.equal(eligibleCandidates(config, 'Davide F.'), null);
        const candidates = eligibleCandidates(config, 'Davide F');
        assert.equal(candidates.includes('Davide F'), false);
        const votes = candidates.slice(0, config.maxVotes);
        assert.equal(validBallot(config, 'Davide F', votes), true);
        assert.equal(validBallot(config, 'Ospite', votes), false);
        assert.equal(validBallot(config, 'Davide F', votes.slice(1)), false);
        assert.equal(validBallot(config, 'Davide F', [...votes, 'Mary']), false);
        assert.equal(validBallot(config, 'Davide F', ['Davide F', ...votes.slice(1)]), false);
        assert.equal(validBallot(config, 'Davide F', [votes[0], votes[0], ...votes.slice(2)]), false);
        assert.equal(validBallot(config, 'Davide F', ['Ospite', ...votes.slice(1)]), false);
    }
    assert.equal(validBallot(undefined, 'Pepah', []), false);
});
