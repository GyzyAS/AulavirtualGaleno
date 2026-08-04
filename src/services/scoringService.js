const round = (value, digits) => Number(Number(value).toFixed(digits));

const defaultLevels = [
  { key: 'critico', min: 0, max: 39.99 },
  { key: 'en_riesgo', min: 40, max: 59.99 },
  { key: 'regular', min: 60, max: 74.99 },
  { key: 'bueno', min: 75, max: 89.99 },
  { key: 'destacado', min: 90, max: 100 }
];

export function performanceLevel(percentage, levels = defaultLevels) {
  return (
    levels.find((level) => percentage >= Number(level.min) && percentage <= Number(level.max))?.key ||
    defaultLevels.at(-1).key
  );
}

export function scoreAttempt(questions, answers, configuration) {
  const answerMap = new Map(answers.map((answer) => [answer.intentoPreguntaId, answer.alternativaPublicId]));
  const subjectMap = new Map();
  const topicMap = new Map();
  const subtopicMap = new Map();
  let score = 0;
  let maximum = 0;
  let correct = 0;
  let incorrect = 0;
  let blank = 0;

  const addBreakdown = (map, dimension, points, maximumPoints, outcome) => {
    if (!dimension?.id) return;
    const current = map.get(dimension.id) || {
      dimensionId: dimension.id,
      name: dimension.name,
      score: 0,
      maximum: 0,
      correct: 0,
      incorrect: 0,
      blank: 0
    };
    current.score += points;
    current.maximum += maximumPoints;
    current[outcome] += 1;
    map.set(dimension.id, current);
  };

  for (const question of questions) {
    const snapshot = question.snapshot;
    const weight = Number(snapshot.weight);
    const scoring = snapshot.scoring || { correct: 10, blank: 2, incorrect: 0 };
    const maximumPoints = configuration.mode === 'simple' ? 1 : Number(scoring.correct) * weight;
    const selected = answerMap.get(question.id);
    const selectedAlternative = snapshot.alternatives.find((item) => item.publicId === selected);
    let points;
    let outcome;
    if (!selectedAlternative) {
      outcome = 'blank';
      points = configuration.mode === 'simple' ? 0 : Number(scoring.blank) * weight;
      blank += 1;
    } else if (selectedAlternative.isCorrect) {
      outcome = 'correct';
      points = maximumPoints;
      correct += 1;
    } else {
      outcome = 'incorrect';
      points = configuration.mode === 'simple' ? 0 : Number(scoring.incorrect) * weight;
      incorrect += 1;
    }
    score += points;
    maximum += maximumPoints;
    addBreakdown(subjectMap, snapshot.subject, points, maximumPoints, outcome);
    addBreakdown(topicMap, snapshot.topic, points, maximumPoints, outcome);
    addBreakdown(subtopicMap, snapshot.subtopic, points, maximumPoints, outcome);
  }

  const percentage = maximum ? round((score / maximum) * 100, 2) : 0;
  const normalize = (map) =>
    [...map.values()].map((item) => ({
      ...item,
      score: round(item.score, 3),
      maximum: round(item.maximum, 3),
      percentage: item.maximum ? round((item.score / item.maximum) * 100, 2) : 0
    }));

  return {
    score: round(score, 3),
    maximum: round(maximum, 3),
    percentage,
    correct,
    incorrect,
    blank,
    level: performanceLevel(percentage, configuration.levels),
    subjects: normalize(subjectMap),
    topics: normalize(topicMap),
    subtopics: normalize(subtopicMap)
  };
}
