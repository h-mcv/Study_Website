import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkStructuredOffline({ web, device, deckName }) {
  async function refresh(account) {
    await account.getByRole('button', { name: 'Refresh account data' }).click();
    await account.getByRole('navigation', { name: 'Staging study views' }).waitFor();
  }
  async function edit(account, { offline = false } = {}) {
    const fieldset = account.getByRole('group', { name: 'Account flashcards' });
    const details = account.getByText(offline ? 'Edit flashcards offline' : 'Edit private flashcards', { exact: true });
    const select = account.getByRole('combobox', { name: /^Private deck/ });
    if (!await select.isVisible()) await details.click();
    await select.selectOption({ label: deckName });
    return fieldset;
  }
  const format = web.account.getByRole('combobox', { name: /^Card format/ });
  await web.account.getByRole('button', { name: 'Flashcards', exact: true }).click();
  await edit(web.account);
  await web.account.getByRole('button', { name: 'Add section', exact: true }).click();
  await web.account.getByLabel('Section name').fill('Methods');
  await web.account.getByRole('button', { name: 'Save section', exact: true }).click();
  await web.account.getByRole('button', { name: 'Add subsection to Methods' }).click();
  await web.account.getByLabel('Section name').fill('Recall');
  await web.account.getByRole('button', { name: 'Save section', exact: true }).click();
  await web.account.getByRole('button', { name: 'Add card', exact: true }).click();
  await format.selectOption('list');
  await web.account.getByRole('combobox', { name: /^Card section/ }).selectOption({ label: 'Methods › Recall' });
  await web.account.getByLabel('Card prompt').fill('Name the materials');
  await web.account.getByLabel('List items').fill('Copper\nWater');
  await web.account.getByRole('button', { name: 'Save card', exact: true }).click();
  await web.account.getByRole('button', { name: 'Edit Name the materials', exact: true }).waitFor();
  await web.account.getByRole('button', { name: 'Add card', exact: true }).click();
  await format.selectOption('graph');
  await web.account.getByLabel('Card prompt').fill('Draw an axis');
  await web.account.getByRole('button', { name: 'Add axes' }).click();
  await web.account.getByLabel('Drawing notes').fill('Use clear scale markings');
  await web.account.getByRole('button', { name: 'Save card', exact: true }).click();
  await web.account.getByRole('button', { name: 'Move Draw an axis up' }).click();
  const editing = web.account.getByRole('group', { name: 'Account flashcards' });
  await editing.getByRole('button', { name: 'Edit Draw an axis' }).waitFor();
  await web.account.getByRole('button', { name: deckName, exact: true }).click();
  await web.account.getByRole('combobox', { name: /^Study section/ }).selectOption({ label: 'Methods › Recall' });
  await web.account.getByText('Name the materials', { exact: true }).waitFor();
  await web.account.getByRole('button', { name: 'Show answer' }).click();
  await web.account.getByText('Copper', { exact: true }).waitFor();

  await refresh(device.account);
  await device.account.getByRole('button', { name: 'Planner', exact: true }).click();
  await device.account.getByRole('button', { name: 'Tasks and study plan', exact: true }).click();
  await device.account.getByRole('button', { name: 'Add task', exact: true }).click();
  await device.account.getByLabel('Task name').fill('Planner change during offline draft');
  await device.account.getByRole('button', { name: 'Save task' }).click();
  await device.account.getByText('Planner change during offline draft', { exact: true }).first().waitFor();

  await web.page.context().setOffline(true);
  await web.account.getByText('Edit flashcards offline', { exact: true }).waitFor();
  await edit(web.account, { offline: true });
  await web.account.getByRole('button', { name: 'Edit Name the materials' }).click();
  await web.account.getByLabel('List items').fill('Copper\nWater\nSalt');
  await web.account.getByRole('button', { name: 'Save card', exact: true }).click();
  await web.account.getByText(/Saved on this device/).waitFor();
  await web.account.getByRole('heading', { name: 'Offline flashcard edits' }).waitFor();
  await web.page.context().setOffline(false);
  await web.account.getByRole('button', { name: 'Sync offline edits' }).click();
  await web.account.getByText('The device copy is synced.').waitFor();
  await refresh(device.account);
  await device.account.getByRole('button', { name: 'Flashcards', exact: true }).click();
  await edit(device.account);
  await device.account.getByRole('button', { name: 'Edit Name the materials' }).click();
  assert.equal(await device.account.getByLabel('List items').inputValue(), 'Copper\nWater\nSalt');
  await device.account.getByRole('button', { name: 'Cancel', exact: true }).click();

  await web.page.context().setOffline(true);
  await web.account.getByText('Edit flashcards offline', { exact: true }).waitFor();
  await edit(web.account, { offline: true });
  await web.account.getByRole('button', { name: 'Edit Name the materials' }).click();
  await web.account.getByLabel('List items').fill('Copper\nWater\nLocal entry');
  await web.account.getByRole('button', { name: 'Save card', exact: true }).click();
  await web.account.getByText(/Saved on this device/).waitFor();
  await device.account.getByRole('button', { name: 'Edit Name the materials' }).click();
  await device.account.getByLabel('List items').fill('Copper\nWater\nCloud entry');
  await device.account.getByRole('button', { name: 'Save card', exact: true }).click();
  await device.account.getByRole('button', { name: 'Edit Name the materials' }).waitFor();
  await web.page.context().setOffline(false);
  await web.account.getByRole('button', { name: 'Sync offline edits' }).click();
  await web.account.getByText(/both been kept/).waitFor();
  const exported = web.page.waitForEvent('download');
  await web.account.getByRole('button', { name: 'Download device copy' }).click();
  const record = JSON.parse(await readFile(await (await exported).path(), 'utf8'));
  assert.ok(record.edits[0].next.cards.some(card => card.data?.items?.includes('Local entry')));
  await edit(web.account);
  await web.account.getByRole('button', { name: 'Edit Name the materials' }).click();
  assert.equal(await web.account.getByLabel('List items').inputValue(), 'Copper\nWater\nCloud entry');
  await web.account.getByRole('button', { name: 'Cancel', exact: true }).click();
  await web.account.getByRole('button', { name: 'Create private deck' }).click();
  const musicDeck = deckName + ' audio';
  await web.account.getByLabel('Deck name').fill(musicDeck);
  await format.selectOption('music-extract');
  await web.account.getByLabel('Card prompt').fill('Identify the extract');
  await web.account.getByLabel('Notes and headings').fill('- Synthetic example');
  const frame = Buffer.alloc(417);
  frame.write('fffb90c4', 'hex');
  await web.account.getByLabel('MP3 recording').setInputFiles({
    name: 'synthetic.mp3', mimeType: 'audio/mpeg', buffer: Buffer.concat(Array(48).fill(frame))
  });
  await web.account.getByText('synthetic.mp3', { exact: true }).waitFor();
  await web.account.getByLabel('Start (seconds)').fill('0.1');
  await web.account.getByLabel('End (seconds)').fill('0.9');
  await web.account.getByRole('button', { name: 'Save private deck' }).click();
  await web.account.getByRole('button', { name: musicDeck, exact: true }).click();
  await web.account.getByRole('button', { name: 'Load recording' }).click();
  const audio = web.account.locator('audio');
  await audio.waitFor();
  await web.page.waitForFunction(() => document.querySelector('audio')?.readyState >= 1);
  assert.ok(await audio.evaluate(player => player.duration >= 0.9 && player.currentTime >= 0.09));
}
