import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function checkStagingWrites({ web, device, stageOrigin }) {
  const marker = randomUUID().slice(0, 8);
  const title = 'Staging planner ' + marker;
  const forgotten = 'Lost receipt ' + marker;
  const losing = 'Stale planner ' + marker;
  const deck = 'Staging deck ' + marker;
  const renamed = 'Renamed deck ' + marker;

  async function planner(account) {
    await account.getByRole('button', { name: 'Planner', exact: true }).click();
    await account.getByRole('button', { name: 'Tasks and study plan' }).click();
  }
  async function task(account, label) {
    await account.getByRole('button', { name: 'Add task' }).click();
    await account.getByLabel('Task name').fill(label);
    await account.getByRole('button', { name: 'Save task' }).click();
  }
  async function refresh(account) {
    await account.getByRole('button', { name: 'Refresh account data' }).click();
    await account.getByRole('navigation', { name: 'Staging study views' }).waitFor();
  }
  async function detectUpdate(target) {
    await target.page.bringToFront();
    await target.page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await target.account.getByText('New account data is available. Refresh to review it.').waitFor();
  }

  await Promise.all([planner(web.account), planner(device.account)]);
  await task(web.account, title);
  await web.account.getByText(title, { exact: true }).waitFor();
  await web.account.getByRole('button', { name: 'Overview', exact: true }).click();
  await web.account.getByRole('heading', { name: 'Study overview' }).waitFor();
  await web.account.getByRole('button', { name: 'Open tasks and study plan' }).click();
  await web.account.getByText(title, { exact: true }).waitFor();
  await detectUpdate(device);
  await task(device.account, losing);
  await device.account.getByText(/account changed elsewhere/).first().waitFor();
  await device.account.getByRole('button', { name: 'Reload planner' }).click();
  await planner(device.account);
  await device.account.getByText(title, { exact: true }).waitFor();
  assert.equal(await device.account.getByText(losing, { exact: true }).count(), 0);

  const rpc = stageOrigin + '/rest/v1/rpc/save_study_state';
  let committed = false;
  await web.page.route(rpc, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const response = await route.fetch();
    committed = response.ok() && typeof (await response.json()) === 'string';
    await route.abort('failed');
  }, { times: 1 });
  await task(web.account, forgotten);
  await web.account.getByText(/save could not be confirmed/).waitFor();
  assert.ok(committed, 'The fixture must lose the response after staging has committed.');
  assert.equal(await web.account.getByRole('button', { name: 'Save task' }).isEnabled(), false);
  await web.account.getByRole('button', { name: 'Reload planner' }).click();
  await planner(web.account);
  await web.account.getByText(forgotten, { exact: true }).waitFor();

  await web.account.getByRole('button', { name: 'Flashcards', exact: true }).click();
  await web.account.getByText('Edit private flashcards', { exact: true }).click();
  await web.account.getByRole('button', { name: 'Create private deck' }).click();
  await web.account.getByLabel('Deck name').fill(deck);
  await web.account.getByLabel('Card prompt').fill('Two plus two');
  await web.account.getByLabel('Card answer').fill('Four');
  await web.account.getByRole('button', { name: 'Save private deck' }).click();
  await web.account.getByRole('button', { name: deck, exact: true }).waitFor();
  const privateDeck = web.account.getByRole('combobox', { name: /Private deck/ });
  await privateDeck.selectOption({ label: deck });
  await web.account.getByRole('button', { name: 'Rename deck' }).click();
  await web.account.getByLabel('Deck name').fill(renamed);
  await web.account.getByRole('button', { name: 'Save deck name' }).click();
  await web.account.getByRole('button', { name: renamed, exact: true }).waitFor();
  await web.account.getByRole('button', { name: 'Edit Two plus two' }).click();
  await web.account.getByLabel('Card prompt').fill('Two plus two equals');
  await web.account.getByRole('button', { name: 'Save card' }).click();
  await web.account.getByRole('button', { name: 'Edit Two plus two equals' }).waitFor();

  await web.account.getByRole('button', { name: renamed, exact: true }).click();
  await web.account.getByRole('button', { name: 'Start saved test (1 card)' }).click();
  await web.account.getByLabel('Your answer').fill('Four');
  await web.account.getByRole('button', { name: 'Save answer and pause' }).click();
  await web.account.getByRole('button', { name: 'Resume ' + renamed }).waitFor();

  await detectUpdate(device);
  await refresh(device.account);
  await device.account.getByRole('button', { name: 'Saved study sessions', exact: true }).click();
  await device.account.getByRole('button', { name: 'Resume ' + renamed }).click();
  assert.equal(await device.account.getByLabel('Your answer').inputValue(), 'Four');
  await device.account.getByRole('button', { name: 'Compare with model answer' }).click();
  await device.account.getByRole('button', { name: 'Missed it' }).click();
  await device.account.getByRole('heading', { name: 'Saved result · 0%' }).waitFor();
  await refresh(web.account);
  await web.account.getByRole('button', { name: 'Resume ' + renamed }).click();
  await web.account.getByRole('heading', { name: 'Saved result · 0%' }).waitFor();
  await web.account.getByRole('button', { name: 'Start retry round' }).click();
  await web.account.getByLabel('Your answer').fill('Four');
  await web.account.getByRole('button', { name: 'Compare with model answer' }).click();
  await web.account.getByRole('button', { name: 'Got it' }).click();
  await web.account.getByRole('button', { name: 'Finish saved test' }).click();
  await web.account.getByText(renamed + ' · 50% average · 2 answers', { exact: true }).waitFor();

  await refresh(device.account);
  await device.account.getByText(renamed + ' · 50% average · 2 answers', { exact: true }).waitFor();
  assert.equal(await device.account.getByRole('button', { name: 'Resume ' + renamed }).count(), 0);
  return { title, renamed };
}
