# Gentelella dashboard guide

## Run the dashboard

Use Node.js 24 and npm from the repository root. Build the template into `dist/` and serve it locally.

```sh
npm ci
npm run build
npm run preview
```

Open `production/index.html` at the address printed by the preview server. The examples below use URLs relative to the dashboard directory.

## Explore Enterprise orders

1. Find a recent order, inspect its details and open the orders view.
2. Open `index.html?tool=report`, select **Paid** and choose **Export CSV** to download the filtered rows.
3. Choose **Ask analyst**. Try “What is the total for the visible orders?” and select **View records** to check the answer.

By default the analyst uses local rules and sample records. It works offline once its modules have loaded and requires no AI service or API key.

Open `projects.html` alongside the dashboard in `production/`. Filter the projects and add a task. Open `user_management.html` to inspect team members.

## Client milestones

Open **Client milestones** from the original navigation or visit `index.html?tool=focus`. Filter milestones by project, add a deadline and check it on the project timeline. Completing it updates the same task on the board.

## Messages, tasks and notifications

Use **Activity notifications** in display preferences for recent activity, unread items and shortcuts. Active team members have a **Message** link to their conversation. The local team inbox supports draft recovery on input, an unread filter, bulk archive and undo. Mail, chat, billing and invitation actions use sample data in your browser.

Move a board card by dragging it or use its stage selector. In **Projects**, choose **Calendar** to keep the project filter. Reschedule a deadline and reopen the same task to see its adjusted start date. **Export ICS** downloads calendar data for the current selection. This does not send calendar invitations.

## Subscription demo

Choose a plan to review credits, amount due and the next renewal date. Cancel renewal and resume from Billing. Search invoices by ID and preview one before printing. In Automations, run your rules to inspect the measured values and thresholds behind each result. In Dashboard builder, enable AI spending and Unread mail under Optional widgets.

## Search, pins and message actions

Open **Search records and pins** from the header search or the display preferences panel. The keyboard shortcuts are **Ctrl+K**, **⌘K** and **/** outside an input. Use the arrow keys and Enter to open a result. Escape closes the list. Choose **Pin this page** and reopen an empty search to see your shortcuts. Pins remember the page, without the selected record, draft or search query.

Type at least two characters to find saved records. Try **ORD-10522** for a sales order, **Sara Kim** for a member, or search for enterprise orders and projects. Unsent drafts stay out of search. Links open records on this template’s own pages. Changes and pins are stored in the current browser on this origin.

1. Search for **Customer feedback summary** and open the email result.
2. Select **Create task**, review the suggested title, choose a project and due date, then save. **Open task** brings up the saved task. Use **View original email** to return to the message.
3. Choose **Schedule event** on the same message. Set a date and either enter both times or leave them blank for an all-day event. Reload and use **Open event** to change the date.
4. Try the same actions on a chat message. Each message can have one task and one event. Deleting one restores the matching creation action.

The linked records use the project and calendar tools. Where the template also has a separate calendar, look for **From messages**. Scheduling creates a local record and sends no invitations.

### Extend search

The built-in page list lives in `public/native-ui/tools/pages.js`. Add your page there and in the original navigation. The optional `window.dashboardRecords(query)` provider can return more results with a group, title, description in the detail field and a local HTML link relative to the dashboard. Use stable IDs and include only records the current user should see.

## Customize the dashboard

Open `index.html?tool=customize`. Move **Revenue and conversions** up, then use **Preview** to find it on the page. Hide another section and choose **Done**. Reload the dashboard to confirm the layout. **Export JSON** saves a copy that you can restore with **Import JSON** after trying **Reset**.

Use the appearance and language controls to try dark mode, Spanish or Arabic. Arabic switches the layout to right-to-left.

For a new page, open `index.html?tool=templates` and add a **Task list** or **Contact form**. Copy or download the HTML fragment and place it in a page that loads Gentelella styles. Include `../native-ui/tools/tools.css` and `native-ui/tools/extensions.css` alongside the template styles. The starter cards and table use the current dashboard filter and include up to ten rows in the exported fragment. Connect any form handlers your application needs.

## Save a table view

Open `index.html?tool=team` and search for **Engineering**. Select a column heading to sort, choose **Columns** to hide a field, then **Save view**. Reopen it from **Saved views**. **Copy view link** includes search text, report filters, sorting and visible columns. Check the URL before sharing it. A link contains no selection and transfers no data between browsers.

Select individual rows or all visible rows and choose **Export selected**. The download includes only displayed data columns. **Change roles** lists each person's current and proposed roles for review before confirmation. Owners are protected. The same view controls are available on reports, sales orders and daily usage.

## Plan a project

Open `index.html?tool=projects&view=timeline`. Filter by assignee or switch between Board, Timeline and Milestones. Select a task to set its start and due dates. Change its type to **Milestone** for a single date. The timeline and calendar use the same local tasks as the board.

## Follow a report into the analyst

1. Open `index.html?tool=report`, choose a filter and select a bar with Enter or a tap. **Export selection** downloads just that bar's records. The header's **Export report** downloads the entire filtered report.
2. Select **Ask analyst**, then **Rename chat**. Enter an unfinished question, start a **New chat**, and return via **Saved chats**. Your draft is local to the original conversation. Search includes submitted questions and answers only.
3. **View records** reopens the answer's report with its original filters. The answer stays as written. A refresh notice identifies changed data or a different display language. In the sales report, use a channel or day bar to inspect matching orders.

The default analyst works offline with sample data. To use a connected service, implement a same-origin JSON endpoint at `./api/analyst` relative to the dashboard. Select **Server analyst** under **Answer with** for that visit. Each request sends the question, locale, and report summary (including filters, metrics and record count). It omits prior chat messages and raw rows. Summaries can contain product names and order IDs. Use only sample data in the demo.

The service must return JSON with a nonempty `text` string of up to 4,000 characters. Source links are generated locally. A timeout, redirect, invalid response or unavailable endpoint switches back to the local demo. Keep provider credentials on the server.

### Build a page from components

Open `index.html?tool=templates&catalog=1` or choose **Page templates → Component library**. Search for **Bar chart**, pick a dashboard filter, change the heading and choose **Insert into page**. Use **Edit** beside a component to adjust its content, filter, row limit or data source. The arrows move it up and down. Try **Undo**, **Redo**, **Mobile preview** and **RTL preview**. These preview controls leave the rest of the dashboard unchanged.

The library offers 33 components, including the dashboard’s own summary, chart, table and metrics. You can place up to 24 on a page. Edits save in the current browser. Undo and redo retain up to 40 recent changes until you leave the editor. Open an individual example with `index.html?tool=templates&component=chart` or change the component to `orders`, `tasks` or `members`. For these three, **Local data** uses the dashboard stores. **HTTP** reads the corresponding `./api/orders.json`, `./api/tasks.json` or `./api/members.json` relative to the page. Return an object with an `items` array matching **API adapters**. Try an empty array, then restore sample rows and choose **Retry**.

Expand **Component HTML** in the library to copy an individual example. On the editor page, **Copy HTML** and **Download HTML** give you the page fragment to use with the original dashboard styles and both tool stylesheets. **Download standalone HTML** saves an offline document with its own styles and the selected writing direction. Both exports contain a snapshot of the displayed rows, including any records you load over HTTP. Check them before sharing. Neither export contacts an API or submits forms. When a request fails, retry it or remove the block before exporting. Use the generated resource pages for live data.

Choose **Export project** to keep an editable JSON file. Choose **Import project**, review its components and click **Apply project**. The editor accepts up to 24 blocks and 256 KiB. Undo reverses a replacement. Try `index.html?tool=templates&starter=chart,records,invoice` for a prefilled layout. A standalone HTML export supports built-in interactions such as polls, tabs and calculators. These reset on reload. HTML fragments remain static.

### Save and reuse a dashboard layout

Open `index.html?tool=customize`. Drag a section by its handle, press the arrow keys, Home or End on the handle, or use the move buttons on touch screens. Open **Card widths** for a section to hide an individual card or give it half or full width on desktop. A custom width switches a CSS grid to two columns. At widths below 1,100 pixels the template keeps its responsive sizing. **Optional widgets** adds links to the current dashboard report, project milestones, events linked to messages, or weekly sales. Pick a width and place the widgets above or below the original sections.

The active layout saves automatically in this browser. Use **Save layout** to capture a named copy. **Restore layout** reopens that copy without changing the saved version. **Reset** brings back the original dashboard, including its card widths, and keeps named copies. Undo and redo work until you leave the editor. Export JSON to move the active layout to another browser. This template also accepts its earlier files containing only sections.

### Preview a theme

Open `index.html?tool=theme`. Change the accent, theme, language, spacing, typeface or desktop navigation. Check the original widgets below the controls. **Discard** cancels the preview. **Apply** saves it for this template and reloads the page. **Undo** also offers the previously applied theme for preview. Use **Copy CSS variables** for the selected design tokens or export JSON to transfer all choices, including language and mode. Importing JSON only starts a preview.

## Generate a data page

Visit `index.html?tool=api-adapters` to preview a starter, open it in the page builder or get a command to use in the source checkout. Run one of these examples from the root of the source project.

```sh
node scripts/create-dashboard-page.mjs open-orders orders local
node scripts/create-dashboard-page.mjs team-roster members http
node scripts/create-dashboard-page.mjs work-list tasks local
```

Rebuild with `npm run build`. The example routes are `index.html?tool=page-open-orders`, `index.html?tool=page-team-roster` and `index.html?tool=page-work-list` relative to the dashboard. Each command adds the route to `public/native-ui/tools/registered.js` and the existing menu in `src/v4/shell-render.js`. Each page uses the dashboard's built index, navigation, style sheets and adapter validation. The generator rejects duplicate names. Commit both modified source files and any tracked build outputs.

The local adapter reads demo records. For HTTP, serve an object with an `items` array from `./api/members.json`, `./api/orders.json` or `./api/tasks.json` on the same origin. Use the adapter's JSON export as a sample. An empty array displays an empty state. Retry is available for failed and empty responses. The separate HTML download in the builder is a snapshot.

## Connect a model on your server

The source download includes `examples/analyst-handler.mjs`, an optional handler for a Fetch API Request. Mount `analystHandler(request)` at `./api/analyst` behind your own authentication, access controls and rate limits. Configure `ANALYST_ENDPOINT` with an HTTPS chat completions URL, `ANALYST_MODEL` and `ANALYST_KEY` in the server environment. Keep these out of the static root and client build. Use a provider approved for the data in summaries and questions. The preview has no provider configured.

### Projects and components

Use **Milestones** on Projects to open key dates. Open the **Page builder** from the component playground to use a configurable example.

## Extend the template

- Edit [the dashboard source](production/index.html) to change the original sections. Use `data-widget-title` to name each section in the builder.
- Check [the tool configuration](public/native-ui/tools/host.js) for the container, section selectors, styles and page destinations.
- Try `index.html?tool=api-adapters` with sample orders, tasks or members. Export the JSON to inspect the expected fields. For example, serve the exported orders as `./api/orders.json` relative to the dashboard, switch to **HTTP**, select **orders** and choose **Load data**. The adapter reads a same-origin JSON object with an `items` array. See [field validation](public/native-ui/tools/data/resource-adapters.js).

Use sample data only. Browser storage is local to this site and browser profile. Clearing site data removes saved changes. The demo has no backend for authentication, access control, email delivery or payments. Connect those services before using real accounts or data.

## Test the dashboard

Run the build first. From the repository root, install the separate browser dependencies and Chromium, then run the display, interaction and tool checks. The tests read the files directly and start their own browser.

```sh
cd browser-tests
npm ci
npx playwright install chromium
cd ..
npm run test:tools
```
