import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const quizId = process.argv[2] ?? 'quiz_regioni_italiane';
const validQuizId = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;

if (process.argv.length > 3 || !validQuizId.test(quizId)) {
    console.error('Errore: identificatore quiz non valido. Usa solo lettere minuscole, numeri e underscore (es. melevisione_quiz).');
    process.exit(1);
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(scriptDirectory, '..');
const adminPath = path.join(projectDirectory, 'src', 'data', `${quizId}_admin.json`);
const publicPath = path.join(projectDirectory, 'public', 'data', `${quizId}.json`);

let adminData;
try {
    adminData = JSON.parse(fs.readFileSync(adminPath, 'utf-8'));
} catch (error) {
    const reason = error instanceof SyntaxError ? 'non è JSON valido' : 'manca o non è leggibile';
    console.error(`Errore: il file admin per "${quizId}" ${reason}: ${adminPath}`);
    process.exit(1);
}

if (!adminData || typeof adminData !== 'object' || !Array.isArray(adminData.questions)) {
    console.error(`Errore: il file admin per "${quizId}" non contiene un array questions: ${adminPath}`);
    process.exit(1);
}

const publicData = {
    ...adminData,
    questions: adminData.questions.map((question) =>
        Object.fromEntries(
            Object.entries(question).filter(
                ([field]) => !['correctAnswers', 'points', 'speedBonus', 'answerDescription'].includes(field),
            ),
        ),
    ),
};

fs.writeFileSync(publicPath, JSON.stringify(publicData, null, 2));
console.log(`✅ ${path.relative(projectDirectory, publicPath)} generato correttamente!`);
