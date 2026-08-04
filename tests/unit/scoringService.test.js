import { scoreAttempt } from '../../src/services/scoringService.js';

const distribution = [
  [4, 5.201],
  [4, 5.202],
  [4, 5.303],
  [4, 5.404],
  [4, 5.905],
  [4, 5.406],
  [2, 3.177],
  [4, 3.802],
  [2, 2.576],
  [2, 3.701],
  [2, 3.101],
  [2, 3.502],
  [4, 3.352],
  [2, 2.501],
  [6, 7.603],
  [6, 7.103],
  [2, 4.087],
  [2, 4.087]
];

const questions = distribution.flatMap(([quantity, weight], subjectIndex) =>
  Array.from({ length: quantity }, (_, index) => {
    const id = `${subjectIndex}-${index}`;
    return {
      id,
      snapshot: {
        weight,
        subject: { id: subjectIndex + 1, name: `Asignatura ${subjectIndex + 1}` },
        topic: { id: subjectIndex + 1, name: 'Fundamentos' },
        subtopic: { id: subjectIndex + 1, name: 'Base' },
        alternatives: [
          { publicId: `correct-${id}`, isCorrect: true },
          { publicId: `wrong-${id}`, isCorrect: false }
        ]
      }
    };
  })
);

describe('scoreAttempt', () => {
  test('la plantilla ponderada suma exactamente 3000 puntos', () => {
    const answers = questions.map((question) => ({
      intentoPreguntaId: question.id,
      alternativaPublicId: `correct-${question.id}`
    }));
    const result = scoreAttempt(questions, answers, { mode: 'weighted' });
    expect(result.score).toBe(3000);
    expect(result.maximum).toBe(3000);
    expect(result.percentage).toBe(100);
    expect(result.correct).toBe(60);
  });

  test('sesenta respuestas en blanco obtienen 600 puntos y 20 por ciento', () => {
    const result = scoreAttempt(questions, [], { mode: 'weighted' });
    expect(result.score).toBe(600);
    expect(result.percentage).toBe(20);
    expect(result.blank).toBe(60);
    expect(result.level).toBe('critico');
  });

  test('el modo simple no concede puntos por respuestas en blanco', () => {
    const result = scoreAttempt(questions, [], { mode: 'simple' });
    expect(result.score).toBe(0);
    expect(result.maximum).toBe(60);
    expect(result.percentage).toBe(0);
  });

  test('respeta bases y niveles congelados en configuración', () => {
    const configuredQuestions = questions.map((question) => ({
      ...question,
      snapshot: {
        ...question.snapshot,
        scoring: { correct: 20, blank: 1, incorrect: 0 }
      }
    }));
    const result = scoreAttempt(configuredQuestions, [], {
      mode: 'weighted',
      levels: [
        { key: 'inicio', min: 0, max: 9.99 },
        { key: 'progreso', min: 10, max: 100 }
      ]
    });
    expect(result.score).toBe(300);
    expect(result.maximum).toBe(6000);
    expect(result.percentage).toBe(5);
    expect(result.level).toBe('inicio');
  });
});
