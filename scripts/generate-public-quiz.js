import fs from 'fs';

const adminData = JSON.parse(fs.readFileSync('src/data/quiz_regioni_italiane_admin.json', 'utf-8'));
const publicData = {
    name: adminData.name,
    title: adminData.title,
    questions: adminData.questions.map(({ correctAnswers, points, speedBonus, ...rest }) => rest)
};

fs.writeFileSync('public/data/quiz_regioni_italiane.json', JSON.stringify(publicData, null, 2));
console.log('✅ public/data/quiz_regioni_italiane.json generato correttamente!');
