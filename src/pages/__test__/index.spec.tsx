import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Page } from '../index/+Page';
import { render } from '~/__test__/utils';

const later = () => act(() => new Promise((resolve) => setTimeout(resolve, 550)));

const startedGame = async () => {
  const [page, user] = await render(<Page />);
  await user.click(page.getByRole('button', { name: 'start' }));
  await later();
  return [page, user] as const;
};

describe('Home page', () => {
  it('renders', async () => {
    const [{ container }] = await render(<Page />);
    expect(container).toBeDefined();
  });

  it('plays one turn for a double tap, and undo takes it back', async () => {
    const [{ getByRole, getByText }, user] = await startedGame();
    await user.dblClick(getByRole('button', { name: '5' }));
    expect(getByText('Turn 2')).toBeVisible();

    await user.click(getByRole('button', { name: 'Undo' }));
    expect(getByText('Turn 1')).toBeVisible();
  });

  it('plays the next turn for a later tap', async () => {
    const [{ getByRole, getByText }, user] = await startedGame();
    await user.click(getByRole('button', { name: '5' }));
    await later();
    await user.click(getByRole('button', { name: '5' }));
    expect(getByText('Turn 3')).toBeVisible();
  });

  it('keeps the earlier game for undo when reset is tapped twice', async () => {
    const [{ getByRole, getByText }, user] = await startedGame();
    await user.click(getByRole('button', { name: '5' }));
    await later();
    await user.dblClick(getByRole('button', { name: 'Reset' }));
    expect(getByText('Turn 1')).toBeVisible();

    await user.click(getByRole('button', { name: 'Undo' }));
    expect(getByText('Turn 2')).toBeVisible();
  });

  it('forgets the last step when another tab takes it back', async () => {
    const [{ getByRole }, user] = await startedGame();
    await user.click(getByRole('button', { name: '5' }));
    expect(getByRole('button', { name: 'Undo' })).toBeEnabled();

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'previousState', newValue: null }));
    });
    expect(getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('opens and plays without room to store anything, and says so', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const [{ getByRole, getByText }, user] = await render(<Page />);
    await user.click(getByRole('button', { name: 'start' }));
    expect(getByText('Turn 1')).toBeVisible();
    expect(getByText(/could not store the game/)).toBeVisible();
  });
});
