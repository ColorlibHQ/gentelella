import { canMessageMember, memberThreadId } from './data/chat-members.js';
import { savedTable } from './views.js';
import { registered } from './registered.js';
import { reveal } from './links.js';
import {
  t,
  el,
  link,
  row,
  grid,
  button,
  card,
  metric,
  field,
  form,
  muted,
  table,
  searchTable,
  url,
  params,
  page,
  notice,
  download,
  dialog
} from './core.js';

async function team({ actions, content, render }) {
  const store = await import('./data/workspace-store.js');
  const { getPlanSnapshot } = await import('./data/billing-store.js');
  const { members, activity, settings } = store.readWorkspace();
  const selected = members.find(member => member.id === params.get('member'));
  function review(ids) {
    const picked = ids.map(i => members[i]);
    const editable = picked.filter(user => user.role !== 'owner');
    const choices = field('New role', 'new-role', 'viewer', store.INVITE_ROLES);
    const list = el('div', 'tool-stack');
    const apply = button(
      'Confirm changes',
      async () => {
        const current = store.readWorkspace().members;
        if (
          editable.some(
            a => !current.some(b => b.id === a.id && a.role === b.role && a.email === b.email)
          )
        ) {
          throw new Error(t('Members changed. Reload and review again.'));
        }
        store.changeMemberRoles(
          editable.map(item => item.id),
          choices.querySelector('select').value
        );
        modal.close();
        await render();
      },
      true
    );
    function preview() {
      const role = choices.querySelector('select').value;
      apply.disabled = !editable.some(user => user.role !== role);
      list.replaceChildren(
        ...picked.map(user =>
          el(
            'div',
            'tool-item',
            el('strong', '', user.name),
            user.role === 'owner'
              ? muted('Owner access is protected')
              : t(user.role) + ' → ' + t(role)
          )
        )
      );
    }
    const modal = dialog('Review roles', el('div', 'tool-stack', choices, list, apply));
    choices.addEventListener('change', preview);
    preview();
  }
  const results = savedTable({
    name: 'members',
    title: settings.name,
    initial: selected?.email,
    bulk: { review },
    columns: ['Name', 'Email', 'Department', 'Role', 'Status', 'Actions'],
    rows: members.map(member => {
      const manage = button('Edit', () => {
        const modal = dialog(
          member.name,
          form([field('Role', 'role', member.role, store.INVITE_ROLES)], 'Save', values => {
            store.changeMemberRole(member.id, values.role);
            modal.close();
            return render();
          })
        );
        const invite = member.status === 'pending';
        const suspend = member.status === 'active';
        modal.append(
          button(invite ? 'Cancel invitation' : suspend ? 'Suspend' : 'Activate', () => {
            if (invite) store.cancelInvitation(member.id);
            else {
              const { plan, seats } = getPlanSnapshot();
              if (!suspend && seats >= plan.seats) throw new Error(t('No available seats'));
              store.setMemberStatus(member.id, suspend ? 'suspended' : 'active');
            }
            modal.close();
            return render();
          })
        );
      });
      return [
        member.name,
        member.email,
        member.department,
        t(member.role),
        t(member.status),
        row(
          member.role === 'owner' ? '—' : manage,
          canMessageMember(member)
            ? link('Message', url('chat', { chat: memberThreadId(member.id) }))
            : null
        )
      ];
    })
  });
  function invite() {
    const modal = dialog(
      'Invite member',
      form(
        [
          field('Email', 'email', '', 'email', { required: true }),
          field('Name', 'name'),
          field('Department', 'department'),
          field('Role', 'role', settings.defaultRole, store.INVITE_ROLES),
          muted('Local invitation only.')
        ],
        'Invite member',
        values => {
          store.inviteMember(values);
          modal.close();
          return render();
        }
      )
    );
  }
  actions.prepend(button('Invite member', invite, true), link('Billing', url('billing')));
  content.append(
    results,
    grid(
      card(
        'Team settings',
        form(
          [
            field('Team name', 'name', settings.name, 'text', { required: true }),
            field('Default role', 'defaultRole', settings.defaultRole, store.INVITE_ROLES)
          ],
          'Save',
          values => {
            store.saveWorkspaceSettings(values);
            return render();
          }
        )
      ),
      card(
        'Recent activity',
        ...activity.slice(0, 5).map(event => el('div', 'tool-item', event.message))
      )
    )
  );
  if (selected) reveal(results.querySelector('tbody tr'));
}

async function usage({ content, actions, render }) {
  const store = await import('./data/usage-model.js');
  const view = store.getUsageReport(Object.fromEntries(params));
  const budget = store.getBudgetSnapshot();
  actions.prepend(link('Automations', url('automations')));
  const filters = row(
    field(
      'Period',
      'period',
      view.period,
      store.PERIODS.map(option => [option.id, option.label])
    ),
    field('Model', 'model', view.model, [
      ['all', 'All'],
      ...store.MODELS.map(option => [option.id, option.name])
    ])
  );
  filters.addEventListener('change', () => {
    filters.querySelectorAll('select').forEach(node => params.set(node.name, node.value));
    history.replaceState(null, '', '?' + params);
    render();
  });
  const n = value => value.toLocaleString(document.documentElement.lang);
  const amount = store.formatCost;
  const budgetEditor = form(
    [
      field('Monthly budget (USD)', 'budget', budget.budgetCents / 100, 'number', {
        required: true,
        min: 0.01,
        max: 1000000,
        step: 0.01
      })
    ],
    'Save',
    values => {
      store.saveBudget(values.budget);
      return render();
    }
  );
  content.append(
    card('', filters),
    grid(
      metric('Requests', n(view.totals.requests)),
      metric('Tokens', n(view.totals.tokens)),
      metric('Cost', amount(view.totals.costMicros)),
      metric('Monthly budget used', budget.percentUsed.toFixed(1) + '%')
    ),
    grid(
      card('Budget', budgetEditor),
      card(
        'By model',
        table(
          ['Model', 'Requests', 'Cost'],
          view.byModel.map(item => [item.name, n(item.requests), amount(item.costMicros)])
        )
      )
    ),
    savedTable({
      name: 'usage',
      title: 'Daily usage',
      columns: ['Date', 'Requests', 'Tokens', 'Cost'],
      rows: view.daily.map(item => [
        item.date,
        n(item.requests),
        n(item.tokens),
        amount(item.costMicros)
      ])
    })
  );
}
async function automate({ content, actions, render }) {
  const store = await import('./data/automation-store.js');
  const data = store.readAutomations();
  function edit(item) {
    const modal = dialog(
      'Rule',
      form(
        [
          field('Name', 'name', item?.name, 'text', { required: true, maxLength: 72 }),
          field('Metric', 'metric', item?.metric || 'budget', Object.entries(store.metrics)),
          field('Threshold', 'threshold', item?.threshold || 80, 'number', {
            required: true,
            min: 1,
            step: 1
          })
        ],
        'Save',
        async values => {
          await store.saveRule({ ...values, id: item?.id, threshold: Number(values.threshold) });
          modal.close();
          await render();
        }
      )
    );
  }
  actions.prepend(
    link('Usage', url('usage')),
    button('New rule', () => edit()),
    button(
      'Run now',
      async () => {
        await store.runRules();
        await render();
      },
      true
    )
  );
  const rules = data.rules.map(rule =>
    el(
      'div',
      'tool-item',
      el('strong', '', rule.name),
      muted(t(store.metrics[rule.metric]) + ' ≥ ' + rule.threshold),
      row(
        button('Edit', () => edit(rule)),
        button(rule.enabled ? 'Disable' : 'Enable', async () => {
          await store.setRuleEnabled(rule.id, !rule.enabled);
          await render();
        })
      )
    )
  );
  const measure = check => {
    const decimals = check.metric === 'budget' ? 1 : 0;
    const suffix = decimals ? '%' : '';
    return (
      t(store.metrics[check.metric]) +
      ' · ' +
      check.value.toFixed(decimals) +
      suffix +
      ' / ' +
      check.threshold +
      suffix
    );
  };
  const flags = data.flags
    .filter(flag => !flag.acknowledgedAt)
    .map(flag =>
      el(
        'div',
        'tool-item',
        flag.name,
        muted(measure(flag)),
        button('Acknowledge', async () => {
          await store.acknowledgeFlag(flag.id);
          await render();
        })
      )
    );
  const history = data.runs.map((run, i) => {
    const details = el(
      'details',
      '',
      el(
        'summary',
        '',
        run.at.slice(0, 19).replace('T', ' ') +
          ' UTC · ' +
          run.checks.filter(item => item.triggered).length +
          ' / ' +
          run.checks.length
      ),
      ...run.checks.map(item => {
        const acknowledged = data.flags.find(flag => flag.id === item.flagId)?.acknowledgedAt;
        return el(
          'div',
          'tool-stack',
          el('strong', '', item.name),
          muted(measure(item)),
          muted(acknowledged ? 'Acknowledged' : item.triggered ? 'Triggered' : 'Below threshold')
        );
      })
    );
    details.open = i === 0;
    return details;
  });
  content.append(
    card('Rules', ...rules),
    grid(
      card('Open alerts', ...(flags.length ? flags : [muted('No alerts')])),
      card('Recent runs', ...(history.length ? history : [muted('No results')]))
    )
  );
}

async function adapters({ content }) {
  const { createWorkspaceAdapter, createHttpAdapter } = await import('./data/resource-adapters.js');
  const starterKind = field('Resource', 'page-resource', 'orders', ['orders', 'tasks', 'members']);
  const starterSource = field('Source', 'page-source', 'local', [
    ['local', 'Sample data'],
    ['http', 'HTTP']
  ]);
  const slug = field('Page address', 'page-slug', 'monthly-orders', 'text', { maxLength: 48 });
  const command = el('code', 'tool-note');
  const example = link('Open example', '#');
  const builder = link('Build a page', '#', true);
  const choices = row(slug, starterKind, starterSource);
  const generated = Object.entries(registered).map(([id, item]) => link(item.title, url(id)));
  const starters = card(
    'Starter pages',
    choices,
    muted('Run this command from the source directory, then rebuild.'),
    command,
    row(example, builder),
    generated.length ? row(muted('Generated pages'), ...generated) : null
  );
  function showCommand() {
    const resource = starterKind.querySelector('select').value;
    const source = starterSource.querySelector('select').value;
    const path = slug.querySelector('input').value;
    command.textContent = /^[a-z][a-z0-9-]{0,47}$/.test(path)
      ? ['node scripts/create-dashboard-page.mjs', path, resource, source].join(' ')
      : t('Use lowercase letters, digits and hyphens.');
    example.href = url('starter', { resource, source });
    builder.href = url('templates', { component: resource, source });
  }
  choices.addEventListener('input', showCommand);
  showCommand();
  const list = el('div', 'tool-stack');
  async function load({ resource, source, directory }) {
    const local = source === 'local';
    const adapter = local ? createWorkspaceAdapter() : createHttpAdapter({ baseUrl: directory });
    list.replaceChildren(muted('Loading…'));
    try {
      const items = await adapter.list(resource);
      const fields = Object.keys(items[0] || {});
      const panel = searchTable(
        resource,
        fields,
        items.map(item => fields.map(key => item[key])),
        resource
      );
      const schema = JSON.stringify({ items: items.slice(0, 1) }, null, 2);
      list.replaceChildren(
        panel,
        card(
          'JSON',
          el('pre', 'tool-note', schema),
          row(
            button('Export JSON', () =>
              download(resource + '.json', JSON.stringify({ items }, null, 2), 'application/json')
            )
          )
        )
      );
    } catch (error) {
      notice(list, error.message, true);
      list.querySelector('.tool-muted')?.remove();
    }
  }
  const filters = form(
    [
      grid(
        field('Source', 'source', 'local', [
          ['local', 'Sample data'],
          ['http', 'HTTP']
        ]),
        field('Resource', 'resource', 'orders', ['orders', 'tasks', 'members']),
        field('API directory', 'directory', './api/')
      )
    ],
    'Load data',
    load
  );
  content.append(card('Data source', filters), starters, list);
  await load({ resource: 'orders', source: 'local' });
}
export async function render(ctx) {
  return { team, usage, automations: automate, 'api-adapters': adapters }[page](ctx);
}
