import {
  Attempt,
  Certificate,
  Question,
  Recommendation,
  Result,
  Simulation,
  SimulationStudent,
  Student,
  Subject,
  SubjectResult
} from '../models/index.js';
import { GeneralResultView } from '../models/views/index.js';
import { studentRepository } from '../repositories/studentRepository.js';
import { settingsService } from './settingsService.js';

class DashboardService {
  async admin() {
    const [students, activeSimulations, completed, average, questions, levelRows, criteria, subjectRows] =
      await Promise.all([
      Student.count({ where: { estado: 'activo' } }),
      Simulation.count({ where: { estado: ['publicado', 'en_desarrollo'] } }),
      Result.count(),
      Result.findOne({
        attributes: [[Result.sequelize.fn('AVG', Result.sequelize.col('porcentaje')), 'value']],
        raw: true
      }),
      Question.count({ where: { estado: 'aprobada' } }),
      Result.findAll({
        attributes: ['nivel', [Result.sequelize.fn('COUNT', Result.sequelize.col('id')), 'total']],
        group: ['nivel'],
        raw: true
      }),
      settingsService.supportCriteria(),
      SubjectResult.findAll({ include: [{ model: Subject, as: 'asignatura' }] })
    ]);
    const atRiskRows = await GeneralResultView.findAll({
      where: { porcentaje: { [Result.sequelize.Sequelize.Op.lt]: criteria.promedioMenor } },
      attributes: ['alumnoId'],
      group: ['alumnoId'],
      raw: true
    });
    const recent = await Simulation.findAll({ order: [['creado_en', 'DESC']], limit: 5 });
    const subjectPerformance = Object.values(
      subjectRows.reduce((accumulator, row) => {
        const key = row.asignaturaId;
        accumulator[key] ||= { name: row.asignatura.nombre, total: 0, count: 0 };
        accumulator[key].total += Number(row.porcentaje);
        accumulator[key].count += 1;
        return accumulator;
      }, {})
    )
      .map((item) => ({ name: item.name, average: item.total / item.count }))
      .sort((left, right) => right.average - left.average);
    return {
      kpis: {
        students,
        activeSimulations,
        completed,
        average: Number(average?.value || 0),
        atRisk: atRiskRows.length,
        questions
      },
      recent,
      levels: Object.fromEntries(levelRows.map((item) => [item.nivel, Number(item.total)])),
      subjectPerformance
    };
  }

  async student(userId) {
    const student = await studentRepository.findByUserId(userId);
    if (!student) return null;
    const assignments = await SimulationStudent.findAll({
      where: { alumnoId: student.id },
      include: [
        { model: Simulation, as: 'simulacro' },
        {
          model: Attempt,
          as: 'intentos',
          include: [
            {
              model: Result,
              as: 'resultado',
              include: [
                { model: Recommendation, as: 'recomendaciones' },
                { model: Certificate, as: 'constancia', required: false }
              ]
            }
          ]
        }
      ],
      order: [[{ model: Simulation, as: 'simulacro' }, 'aperturaEn', 'ASC']]
    });
    const results = assignments.flatMap((assignment) =>
      assignment.intentos.map((attempt) => attempt.resultado).filter(Boolean)
    );
    const average = results.length
      ? results.reduce((sum, result) => sum + Number(result.porcentaje), 0) / results.length
      : 0;
    const weakSubjects = results.length
      ? await SubjectResult.findAll({
          where: { resultadoId: results.map((result) => result.id) },
          include: [{ model: Subject, as: 'asignatura' }],
          order: [['porcentaje', 'ASC']],
          limit: 3
        })
      : [];
    return {
      student,
      assignments,
      results,
      latestResult: results.at(-1) || null,
      latestCertificate:
        results
          .map((result) => result.constancia)
          .filter(Boolean)
          .sort((left, right) => new Date(right.emitidoEn) - new Date(left.emitidoEn))[0] || null,
      stats: {
        completed: results.length,
        average,
        best: results.length ? Math.max(...results.map((item) => Number(item.porcentaje))) : 0,
        latest: results.at(-1)?.porcentaje || 0
      },
      weakSubjects,
      recommendations: results
        .flatMap((result) => result.recomendaciones || [])
        .sort((left, right) => left.prioridad - right.prioridad)
    };
  }
}

export const dashboardService = new DashboardService();
