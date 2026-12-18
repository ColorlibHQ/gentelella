import { render as list, grid, metric, link, url, t, field, button } from './focus-common.js';
import { readTasks, saveTask, taskAssigneeName } from './data/task-store.js';
import { readProjects } from './data/project-records.js';
import { dialog, form } from './core.js';
import { localDate } from './data/calendar-store.js';

export function render(ctx) {
  const projects = readProjects();
  const project = field('Project', 'client', '', [
    ['', 'All'],
    ...projects.map(p => [p.id, p.name])
  ]);
  const chosen = () => project.querySelector('select').value;
  const model = {
    title: 'Client milestones',
    columns: ['Project', 'Milestone', 'Assignee', 'Due date', 'Status'],
    filters: [project],
    rows: () =>
      readTasks()
        .filter(task => task.milestone && (!chosen() || chosen() === task.projectId))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .map(task => ({
          id: task.id,
          task,
          cells: [
            projects.find(p => p.id === task.projectId)?.name,
            task.title,
            taskAssigneeName(task.assigneeId),
            task.dueDate,
            t(task.completed ? 'Done' : 'Open')
          ]
        })),
    summary(rows) {
      const late = rows.filter(r => !r.task.completed && r.task.dueDate < localDate(new Date()));
      return [
        grid(
          metric('Milestones', rows.length),
          metric('Done', rows.filter(r => r.task.completed).length),
          metric('Overdue', late.length)
        )
      ];
    },
    controls({ task }) {
      return [
        button(task.completed ? 'Reopen' : 'Complete', () =>
          model.update(() =>
            saveTask(task, {
              ...task,
              completed: !task.completed,
              stage: task.completed ? 'todo' : 'done'
            })
          )
        ),
        link(
          'Edit',
          url('projects', { task: task.id, project: task.projectId, view: 'milestones' })
        )
      ];
    }
  };
  ctx.actions.prepend(
    button('Add milestone', () => {
      const modal = dialog(
        'Add milestone',
        form(
          [
            field(
              'Project',
              'projectId',
              chosen() || projects[0]?.id,
              projects.map(p => [p.id, p.name]),
              { required: true }
            ),
            field('Milestone', 'title', '', 'text', { required: true, maxLength: 160 }),
            field('Due date', 'dueDate', localDate(new Date()), 'date', { required: true })
          ],
          'Save',
          values => {
            saveTask(null, { ...values, assigneeId: '', milestone: true, stage: 'todo' });
            modal.close();
            project.querySelector('select').value = values.projectId;
            model.update(() => {});
          }
        )
      );
    })
  );
  list(ctx, model);
}
